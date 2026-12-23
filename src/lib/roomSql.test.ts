import { PGlite } from '@electric-sql/pglite'
import { beforeAll, expect, test } from 'vitest'
import migration from '../../supabase/migrations/20261223140000_rooms.sql?raw'

let db: PGlite
const MEDS = ['diabetes', 'bp', 'cholesterol', 'vitamins'].map((id) => ({ id, mark: 'full', minDays: 14 }))
const rx = { meds: MEDS, date: '2026-12-24' }
const report = { bought: [{ id: 'bp', tablets: 30 }], unavailable: ['vitamins'], date: '2026-12-24', urgent: false }

async function asAnon<T>(sql: string, params: unknown[] = []) {
  await db.exec('set role anon')
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role')
  }
}
const newRoom = async () => (await asAnon<{ t: string }>('select public.create_room() t'))[0].t
const add = (token: string, type: string | null, payload: unknown, id = crypto.randomUUID()) =>
  asAnon('select public.add_event($1, $2, $3, $4::jsonb)', [token, id, type, JSON.stringify(payload)])
const read = async (token: string) =>
  (await asAnon<{ r: { id: string; type: string; payload: unknown }[] | null }>('select public.get_room($1) r', [token]))[0].r

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema realtime;
    create table realtime.log (payload jsonb, event text, topic text, private boolean);
    create function realtime.send(payload jsonb, event text, topic text, private boolean) returns void
      language sql as 'insert into realtime.log values ($1, $2, $3, $4)';
  `)
  await db.exec(migration)
}, 60_000)

test('the browser cannot reach the tables or the helpers', async () => {
  const token = await newRoom()
  for (const sql of [
    'select * from public.rooms',
    'select * from public.room_events',
    `insert into public.rooms (token) values ('x')`,
    `delete from public.rooms`,
    `select public.is_valid_event('reset', '{}')`,
    `select public.are_med_ids('{}')`,
  ]) await expect(asAnon(sql), sql).rejects.toThrow(/permission denied/)
  expect(token).toMatch(/^[0-9a-f]{32}$/)
})

test('events come back in order, only for the right token', async () => {
  const a = await newRoom()
  const b = await newRoom()
  await add(a, 'prescription_saved', rx)
  await add(a, 'report_sent', report)
  await add(a, 'clinic_seen', {})
  expect((await read(a))!.map((e) => e.type)).toEqual(['prescription_saved', 'report_sent', 'clinic_seen'])
  expect((await read(a))![1].payload).toEqual(report)
  expect(await read(b)).toEqual([])
  expect(await read('nope')).toBeNull()
  await expect(add('nope', 'reset', {})).rejects.toThrow('room not found')
})

test('sending the same event twice stores it once', async () => {
  const token = await newRoom()
  const id = crypto.randomUUID()
  await add(token, 'report_sent', report, id)
  await add(token, 'report_sent', report, id)
  expect(await read(token)).toHaveLength(1)
})

test('every valid event type is accepted', async () => {
  const token = await newRoom()
  await add(token, 'clinic_action', { action: 'to_doctor' })
  await add(token, 'doctor_decision', { medId: 'cholesterol', decision: 'cheaper_ok' })
  await add(token, 'report_sent', { bought: [], unavailable: [], date: '2026-12-31', urgent: true })
  await add(token, 'reset', {})
  expect(await read(token)).toHaveLength(4)
})

test.each<[string, string | null, unknown]>([
  ['budget in a report', 'report_sent', { ...report, budget: 50000 }],
  ['price inside an item', 'report_sent', { ...report, bought: [{ id: 'bp', tablets: 30, price: 500 }] }],
  ['price inside a medicine', 'prescription_saved', { ...rx, meds: MEDS.map((m) => ({ ...m, price: 1 })) }],
  ['unknown type', 'note', {}],
  ['null type', null, {}],
  ['null payload', 'reset', null],
  ['array payload', 'reset', []],
  ['extra key on reset', 'reset', { a: 1 }],
  ['missing key', 'report_sent', { bought: [], unavailable: [], date: '2026-12-24' }],
  ['null urgent', 'report_sent', { ...report, urgent: null }],
  ['text urgent', 'report_sent', { ...report, urgent: 'true' }],
  ['bought is an object', 'report_sent', { ...report, bought: {} }],
  ['bought item is a number', 'report_sent', { ...report, bought: [1] }],
  ['null tablets', 'report_sent', { ...report, bought: [{ id: 'bp', tablets: null }] }],
  ['zero tablets', 'report_sent', { ...report, bought: [{ id: 'bp', tablets: 0 }] }],
  ['91 tablets', 'report_sent', { ...report, bought: [{ id: 'bp', tablets: 91 }] }],
  ['half a tablet', 'report_sent', { ...report, bought: [{ id: 'bp', tablets: 1.5 }] }],
  ['huge number', 'report_sent', { ...report, bought: [{ id: 'bp', tablets: 1e300 }] }],
  ['same medicine twice', 'report_sent', { ...report, bought: [{ id: 'bp', tablets: 1 }, { id: 'bp', tablets: 1 }] }],
  ['bought and unavailable', 'report_sent', { ...report, unavailable: ['bp'] }],
  ['null unavailable item', 'report_sent', { ...report, unavailable: [null] }],
  ['unknown medicine', 'report_sent', { ...report, unavailable: ['<b>x</b>'] }],
  ['impossible date', 'report_sent', { ...report, date: '2027-02-30' }],
  ['date out of range', 'report_sent', { ...report, date: '1999-01-01' }],
  ['date with a time', 'report_sent', { ...report, date: '2026-12-24T00:00' }],
  ['numeric date', 'report_sent', { ...report, date: 20261224 }],
  ['three medicines', 'prescription_saved', { ...rx, meds: MEDS.slice(1) }],
  ['duplicate medicine', 'prescription_saved', { ...rx, meds: [MEDS[0], ...MEDS.slice(0, 3)] }],
  ['null mark', 'prescription_saved', { ...rx, meds: MEDS.map((m) => ({ ...m, mark: null })) }],
  ['minDays 31', 'prescription_saved', { ...rx, meds: MEDS.map((m) => ({ ...m, minDays: 31 })) }],
  ['unknown action', 'clinic_action', { action: 'approve' }],
  ['null action', 'clinic_action', { action: null }],
  ['null medId', 'doctor_decision', { medId: null, decision: 'gap_ok' }],
  ['unknown decision', 'doctor_decision', { medId: 'bp', decision: 'swap' }],
  ['too large', 'reset', { a: 'x'.repeat(5000) }],
])('rejects %s', async (_name, type, payload) => {
  const token = await newRoom()
  await expect(add(token, type, payload)).rejects.toThrow('invalid event')
  expect(await read(token)).toEqual([])
})

test('a room stops at 200 events', async () => {
  const token = await newRoom()
  await db.query(`insert into public.room_events (room_token, id, type, payload) select $1, gen_random_uuid(), 'clinic_seen', '{}' from generate_series(1, 200)`, [token])
  await expect(add(token, 'clinic_seen', {})).rejects.toThrow('room is full')
})

test('the ping is empty and public, and losing it keeps the event', async () => {
  const token = await newRoom()
  await add(token, 'report_sent', report)
  const { rows } = await db.query('select * from realtime.log where topic = $1', [`room:${token}`])
  expect(rows).toEqual([{ payload: {}, event: 'changed', topic: `room:${token}`, private: false }])

  await db.exec(`create or replace function realtime.send(payload jsonb, event text, topic text, private boolean) returns void language plpgsql as 'begin raise exception ''down''; end'`)
  await add(token, 'clinic_seen', {})
  expect(await read(token)).toHaveLength(2)
})
