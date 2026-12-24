-- Clinics. A clinic is a secret key: whoever holds it can read and write all
-- of its rooms. A room with no clinic is a demo room and works as before.

create table public.clinics (
  key text primary key,
  created_at timestamptz not null default now()
);

alter table public.clinics enable row level security;
revoke all on public.clinics from public, anon, authenticated;

alter table public.rooms add column clinic text references public.clinics (key) on delete cascade;
create index rooms_clinic on public.rooms (clinic);

create function public.is_label(p jsonb, p_max int) returns boolean
language plpgsql immutable set search_path = '' as $$
declare s text;
begin
  if p is null or jsonb_typeof(p) <> 'string' then return false; end if;
  s := p #>> '{}';
  return coalesce(s = btrim(s) and char_length(s) between 1 and p_max and s !~ '[[:cntrl:]]', false);
end $$;

create or replace function public.are_med_ids(p_ids text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    array_position(p_ids, null) is null
      and cardinality(p_ids) = (select count(distinct x) from unnest(p_ids) x)
      and not exists (select 1 from unnest(p_ids) x where x !~ '^[a-z0-9]{1,12}$'),
    false)
$$;

-- Exact keys only, so a budget or price can never be stored, even by mistake.
-- Casts only run after is_whole has accepted the value.
create or replace function public.is_valid_event(p_type text, p_payload jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  item jsonb;
  meds jsonb;
  ids text[] := '{}';
  is_real boolean;
begin
  if p_type is null or p_payload is null or jsonb_typeof(p_payload) <> 'object' then return false; end if;

  case p_type
    when 'clinic_seen', 'reset' then
      return p_payload = '{}'::jsonb;

    when 'clinic_action' then
      if not public.has_exact_keys(p_payload, array['action']) then return false; end if;
      return coalesce(p_payload -> 'action' in ('"contacted"'::jsonb, '"assistance"'::jsonb, '"to_doctor"'::jsonb), false);

    when 'doctor_decision' then
      if not public.has_exact_keys(p_payload, array['medId', 'decision']) then return false; end if;
      if jsonb_typeof(p_payload -> 'medId') <> 'string' then return false; end if;
      return public.are_med_ids(array[p_payload ->> 'medId'])
        and coalesce(p_payload -> 'decision' in ('"cheaper_ok"'::jsonb, '"gap_ok"'::jsonb), false);

    when 'prescription_saved' then
      -- Sample: the four fixed demo medicines. Real: what the doctor wrote.
      is_real := public.has_exact_keys(p_payload, array['meds', 'date', 'patient']);
      if not is_real and not public.has_exact_keys(p_payload, array['meds', 'date']) then return false; end if;
      if not public.is_valid_day(p_payload -> 'date') then return false; end if;
      meds := p_payload -> 'meds';
      if jsonb_typeof(meds) <> 'array' then return false; end if;
      if is_real then
        if not public.is_label(p_payload -> 'patient', 40) then return false; end if;
        if jsonb_array_length(meds) not between 1 and 12 then return false; end if;
      elsif jsonb_array_length(meds) <> 4 then
        return false;
      end if;

      for item in select * from jsonb_array_elements(meds) loop
        if is_real then
          if not public.has_exact_keys(item, array['id', 'mark', 'minDays', 'name', 'part', 'perDay', 'days'])
            or jsonb_typeof(item -> 'id') <> 'string'
            or item -> 'mark' not in ('"full"'::jsonb, '"fewer"'::jsonb, '"wait"'::jsonb)
            or not public.is_whole(item -> 'minDays', 1, 30)
            or not public.is_label(item -> 'name', 60)
            or item -> 'part' not in ('"heart"'::jsonb, '"kidneys"'::jsonb, '"vessels"'::jsonb, '"none"'::jsonb)
            or not public.is_whole(item -> 'perDay', 1, 4)
            or not public.is_whole(item -> 'days', 1, 30) then return false; end if;
          if (item ->> 'minDays')::numeric > (item ->> 'days')::numeric then return false; end if;
        else
          if not public.has_exact_keys(item, array['id', 'mark', 'minDays'])
            or jsonb_typeof(item -> 'id') <> 'string'
            or item -> 'mark' not in ('"full"'::jsonb, '"fewer"'::jsonb, '"wait"'::jsonb)
            or not public.is_whole(item -> 'minDays', 1, 30) then return false; end if;
        end if;
        ids := ids || (item ->> 'id');
      end loop;

      if is_real then return public.are_med_ids(ids); end if;
      return ids @> array['diabetes', 'bp', 'cholesterol', 'vitamins'] and public.are_med_ids(ids);

    when 'report_sent' then
      if not public.has_exact_keys(p_payload, array['bought', 'unavailable', 'date', 'urgent'])
        or not public.is_valid_day(p_payload -> 'date')
        or jsonb_typeof(p_payload -> 'urgent') <> 'boolean'
        or jsonb_typeof(p_payload -> 'bought') <> 'array'
        or jsonb_typeof(p_payload -> 'unavailable') <> 'array' then return false; end if;
      for item in select * from jsonb_array_elements(p_payload -> 'bought') loop
        if not public.has_exact_keys(item, array['id', 'tablets'])
          or jsonb_typeof(item -> 'id') <> 'string'
          or not public.is_whole(item -> 'tablets', 1, 120) then return false; end if;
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
exception when others then
  return false;
end $$;

-- The body of the old add_event, kept in one place for both kinds of caller.
create function public.store_event(p_token text, p_id uuid, p_type text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  -- The lock keeps the event cap and the order right when two screens save at once.
  select clinic into c from public.rooms where token = p_token for update;
  if not found then
    raise exception 'room not found' using errcode = 'P0002';
  end if;

  -- A retry of something already saved.
  if exists (select 1 from public.room_events where room_token = p_token and id = p_id) then
    return;
  end if;

  if p_id is null or octet_length(p_payload::text) > 8000 or not public.is_valid_event(p_type, p_payload) then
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
  if c is not null then
    begin
      perform realtime.send('{}'::jsonb, 'changed', 'room:' || c, false);
    exception when others then
      null;
    end;
  end if;
end $$;

create or replace function public.add_event(p_token text, p_id uuid, p_type text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- A patient's link only reports back; the clinic key does everything else.
  if exists (select 1 from public.rooms where token = p_token and clinic is not null)
    and p_type is distinct from 'report_sent' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform public.store_event(p_token, p_id, p_type, p_payload);
end $$;

create function public.create_clinic() returns text
language plpgsql security definer set search_path = '' as $$
declare k text := replace(gen_random_uuid()::text, '-', '');
begin
  insert into public.clinics (key) values (k);
  return k;
end $$;

create function public.add_staff_event(p_clinic text, p_token text, p_id uuid, p_type text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.clinics where key = p_clinic for update;
  if not found then
    raise exception 'clinic not found' using errcode = 'P0002';
  end if;

  if p_type is null or p_type in ('report_sent', 'reset') then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  -- The first prescription creates the patient's room. If the event is then
  -- rejected, the whole call rolls back and no room is left behind.
  if p_type = 'prescription_saved' and not exists (select 1 from public.rooms where token = p_token) then
    if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
      raise exception 'invalid event' using errcode = '22023';
    end if;
    if (select count(*) from public.rooms where clinic = p_clinic) >= 200 then
      raise exception 'clinic is full' using errcode = '54000';
    end if;
    insert into public.rooms (token, clinic) values (p_token, p_clinic);
  end if;

  -- Same answer for a missing room and another clinic's room.
  perform 1 from public.rooms where token = p_token and clinic = p_clinic;
  if not found then
    raise exception 'room not found' using errcode = 'P0002';
  end if;

  perform public.store_event(p_token, p_id, p_type, p_payload);
end $$;

create function public.get_clinic(p_clinic text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select (
    select coalesce(
      jsonb_agg(jsonb_build_object('token', r.token, 'events', public.get_room(r.token)) order by r.created_at, r.token),
      '[]'::jsonb)
    from public.rooms r
    where r.clinic = c.key
  )
  from public.clinics c
  where c.key = p_clinic
$$;

create function public.delete_case(p_clinic text, p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rooms where token = p_token and clinic = p_clinic;
  if not found then
    return;
  end if;

  begin
    perform realtime.send('{}'::jsonb, 'changed', 'room:' || p_token, false);
  exception when others then
    null;
  end;
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'room:' || p_clinic, false);
  exception when others then
    null;
  end;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_room(), public.get_room(text), public.add_event(text, uuid, text, jsonb),
  public.create_clinic(), public.get_clinic(text),
  public.add_staff_event(text, text, uuid, text, jsonb), public.delete_case(text, text)
to anon, authenticated;
