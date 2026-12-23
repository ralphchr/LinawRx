-- Demo rooms. The browser never touches these tables: it can only call the
-- three functions granted at the end, and only for a room whose token it knows.

create table public.rooms (
  token text primary key,
  created_at timestamptz not null default now()
);

create table public.room_events (
  seq bigint generated always as identity,
  room_token text not null references public.rooms (token) on delete cascade,
  id uuid not null,
  type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (room_token, id)
);

create index room_events_order on public.room_events (room_token, seq);

alter table public.rooms enable row level security;
alter table public.room_events enable row level security;
revoke all on public.rooms, public.room_events from public, anon, authenticated;
revoke all on sequence public.room_events_seq_seq from public, anon, authenticated;

create function public.has_exact_keys(p jsonb, p_keys text[]) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  return p ?& p_keys and (select count(*) from jsonb_object_keys(p)) = cardinality(p_keys);
end $$;

create function public.is_whole(p jsonb, p_min int, p_max int) returns boolean
language plpgsql immutable set search_path = '' as $$
declare n numeric;
begin
  if p is null or jsonb_typeof(p) <> 'number' then return false; end if;
  n := p::text::numeric;
  return n = trunc(n) and n between p_min and p_max;
end $$;

-- True only for a list of distinct, known medicine ids.
create function public.are_med_ids(p_ids text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    p_ids <@ array['diabetes', 'bp', 'cholesterol', 'vitamins']
      and array_position(p_ids, null) is null
      and cardinality(p_ids) = (select count(distinct x) from unnest(p_ids) x),
    false)
$$;

create function public.is_valid_day(p jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare s text;
begin
  if p is null or jsonb_typeof(p) <> 'string' then return false; end if;
  s := p #>> '{}';
  if s !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
  return make_date(left(s, 4)::int, substr(s, 6, 2)::int, right(s, 2)::int)
    between make_date(2026, 1, 1) and make_date(2027, 12, 31);
exception when others then
  return false;
end $$;

-- Exact keys only, so a budget or price can never be stored, even by mistake.
create function public.is_valid_event(p_type text, p_payload jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  item jsonb;
  ids text[] := '{}';
begin
  if p_type is null or p_payload is null or jsonb_typeof(p_payload) <> 'object' then return false; end if;

  case p_type
    when 'clinic_seen', 'reset' then
      return p_payload = '{}'::jsonb;

    when 'clinic_action' then
      if not public.has_exact_keys(p_payload, array['action']) then return false; end if;
      return p_payload -> 'action' in ('"contacted"'::jsonb, '"assistance"'::jsonb, '"to_doctor"'::jsonb);

    when 'doctor_decision' then
      if not public.has_exact_keys(p_payload, array['medId', 'decision']) then return false; end if;
      return jsonb_typeof(p_payload -> 'medId') = 'string'
        and public.are_med_ids(array[p_payload ->> 'medId'])
        and p_payload -> 'decision' in ('"cheaper_ok"'::jsonb, '"gap_ok"'::jsonb);

    when 'prescription_saved' then
      if not public.has_exact_keys(p_payload, array['meds', 'date'])
        or not public.is_valid_day(p_payload -> 'date')
        or jsonb_typeof(p_payload -> 'meds') <> 'array' then return false; end if;
      for item in select * from jsonb_array_elements(p_payload -> 'meds') loop
        if not public.has_exact_keys(item, array['id', 'mark', 'minDays'])
          or jsonb_typeof(item -> 'id') <> 'string'
          or item -> 'mark' not in ('"full"'::jsonb, '"fewer"'::jsonb, '"wait"'::jsonb)
          or not public.is_whole(item -> 'minDays', 1, 30) then return false; end if;
        ids := ids || (item ->> 'id');
      end loop;
      return cardinality(ids) = 4 and public.are_med_ids(ids);

    when 'report_sent' then
      if not public.has_exact_keys(p_payload, array['bought', 'unavailable', 'date', 'urgent'])
        or not public.is_valid_day(p_payload -> 'date')
        or jsonb_typeof(p_payload -> 'urgent') <> 'boolean'
        or jsonb_typeof(p_payload -> 'bought') <> 'array'
        or jsonb_typeof(p_payload -> 'unavailable') <> 'array' then return false; end if;
      for item in select * from jsonb_array_elements(p_payload -> 'bought') loop
        if not public.has_exact_keys(item, array['id', 'tablets'])
          or jsonb_typeof(item -> 'id') <> 'string'
          or not public.is_whole(item -> 'tablets', 1, 90) then return false; end if;
        ids := ids || (item ->> 'id');
      end loop;
      for item in select * from jsonb_array_elements(p_payload -> 'unavailable') loop
        if jsonb_typeof(item) <> 'string' then return false; end if;
        ids := ids || (item #>> '{}');
      end loop;
      -- One list for both, so a medicine can't be bought and unavailable at once.
      return public.are_med_ids(ids);

    else
      return false;
  end case;
end $$;

create function public.create_room() returns text
language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text, '-', '');
begin
  insert into public.rooms (token) values (t);
  return t;
end $$;

create function public.get_room(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select (
    select coalesce(
      jsonb_agg(jsonb_build_object('id', e.id, 'type', e.type, 'payload', e.payload, 'createdAt', e.created_at) order by e.seq),
      '[]'::jsonb)
    from public.room_events e
    where e.room_token = r.token
  )
  from public.rooms r
  where r.token = p_token
$$;

create function public.add_event(p_token text, p_id uuid, p_type text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- The lock keeps the event cap and the order right when two screens save at once.
  perform 1 from public.rooms where token = p_token for update;
  if not found then
    raise exception 'room not found' using errcode = 'P0002';
  end if;

  -- A retry of something already saved.
  if exists (select 1 from public.room_events where room_token = p_token and id = p_id) then
    return;
  end if;

  if p_id is null or octet_length(p_payload::text) > 4000 or not public.is_valid_event(p_type, p_payload) then
    raise exception 'invalid event' using errcode = '22023';
  end if;
  if (select count(*) from public.room_events where room_token = p_token) >= 200 then
    raise exception 'room is full' using errcode = '54000';
  end if;

  insert into public.room_events (room_token, id, type, payload) values (p_token, p_id, p_type, p_payload);

  -- An empty ping: screens refetch. Losing it must not lose the event.
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'room:' || p_token, false);
  exception when others then
    null;
  end;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.create_room(), public.get_room(text), public.add_event(text, uuid, text, jsonb) to anon, authenticated;
