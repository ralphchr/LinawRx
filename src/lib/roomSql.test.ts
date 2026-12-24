import { PGlite } from '@electric-sql/pglite'
import { beforeAll, expect, test } from 'vitest'
import migration from '../../supabase/migrations/20261223140000_rooms.sql?raw'
import clinics from '../../supabase/migrations/20261224150000_clinics.sql?raw'

let db: PGlite
const MEDS = ['diabetes', 'bp', 'cholesterol', 'vitamins'].map((id) => ({ id, mark: 'full', minDays: 14 }))
const rx = { meds: MEDS, date: '2026-12-24' }
const report = { bought: [{ id: 'bp', tablets: 30 }], unavailable: ['vitamins'], date: '2026-12-24', urgent: false }
const realMed = (id: string, patch: Record<string, unknown> = {}) => ({ id, mark: 'full', minDays: 7, name: 'Metformin 500 mg', part: 'none', perDay: 2, days: 30, ...patch })
const real = { meds: [realMed('diabetes'), realMed('bp')], date: '2026-12-24', patient: 'Maria Santos' }
const withMed = (patch: Record<string, unknown>) => ({ ...real, meds: [realMed('bp', patch)] })
const manyMeds = (n: number, patch: Record<string, unknown> = {}) => Array.from({ length: n }, (_, i) => realMed(`m${i}`, patch))
const newToken = () => crypto.randomUUID().replace(/-/g, '')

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
const newClinic = async () => (await asAnon<{ k: string }>('select public.create_clinic() k'))[0].k
const staff = (clinic: string, token: string | null, type: string | null, payload: unknown, id = crypto.randomUUID()) =>
  asAnon('select public.add_staff_event($1, $2, $3, $4, $5::jsonb)', [clinic, token, id, type, JSON.stringify(payload)])
const readClinic = async (clinic: string) =>
  (await asAnon<{ r: { token: string; events: { type: string }[] }[] | null }>('select public.get_clinic($1) r', [clinic]))[0].r
const dropCase = (clinic: string, token: string) => asAnon('select public.delete_case($1, $2)', [clinic, token])
const pings = async (a: string, b: string) =>
  (await db.query<{ topic: string }>('select topic from realtime.log where topic in ($1, $2)', [`room:${a}`, `room:${b}`])).rows.map((r) => r.topic).sort()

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
  await db.exec(clinics)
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
  ['121 tablets', 'report_sent', { ...report, bought: [{ id: 'bp', tablets: 121 }] }],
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
  ['too large', 'reset', { a: 'x'.repeat(8001) }],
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

test('the browser cannot reach clinics, store_event or is_label', async () => {
  for (const sql of [
    'select * from public.clinics',
    'select clinic from public.rooms',
    `select public.store_event('x', gen_random_uuid(), 'reset', '{}')`,
    `select public.is_label('"a"', 5)`,
  ]) await expect(asAnon(sql), sql).rejects.toThrow(/permission denied/)
})

test('a real prescription creates the room, and the clinic sees its patients in order', async () => {
  const k = await newClinic()
  expect(k).toMatch(/^[0-9a-f]{32}$/)
  expect(await readClinic(k)).toEqual([])
  expect(await readClinic('nope')).toBeNull()
  const [a, b] = [newToken(), newToken()]
  await staff(k, a, 'prescription_saved', real)
  await staff(k, b, 'prescription_saved', { ...real, patient: 'Jose Reyes' })
  expect((await read(a))![0].payload).toEqual(real)
  const rooms = (await readClinic(k))!
  expect(rooms.map((r) => r.token)).toEqual([a, b])
  expect(rooms.map((r) => r.events.map((e) => e.type))).toEqual([['prescription_saved'], ['prescription_saved']])
  await staff(k, a, 'clinic_seen', {})
  expect((await read(a))!.map((e) => e.type)).toEqual(['prescription_saved', 'clinic_seen'])
})

test('with only the patient token, a clinic room accepts just a report', async () => {
  const k = await newClinic()
  const t = newToken()
  await staff(k, t, 'prescription_saved', real)
  for (const [type, payload] of [
    ['prescription_saved', rx],
    ['doctor_decision', { medId: 'bp', decision: 'gap_ok' }],
    ['clinic_action', { action: 'contacted' }],
    ['clinic_seen', {}],
    ['reset', {}],
  ] as const) await expect(add(t, type, payload), type).rejects.toThrow('not allowed')
  await add(t, 'report_sent', report)
  expect((await readClinic(k))![0].events.map((e) => e.type)).toEqual(['prescription_saved', 'report_sent'])
})

test('the clinic key cannot send a report or a reset', async () => {
  const k = await newClinic()
  const t = newToken()
  await staff(k, t, 'prescription_saved', real)
  await expect(staff(k, t, 'report_sent', report)).rejects.toThrow('not allowed')
  await expect(staff(k, t, 'reset', {})).rejects.toThrow('not allowed')
  await expect(staff(k, t, null, {})).rejects.toThrow('not allowed')
  expect(await read(t)).toHaveLength(1)
})

test('another clinic cannot write to, delete or take over a room', async () => {
  const [a, b] = [await newClinic(), await newClinic()]
  const t = newToken()
  await staff(a, t, 'prescription_saved', real)
  await expect(staff(b, t, 'clinic_seen', {})).rejects.toThrow('room not found')
  await expect(staff(b, t, 'prescription_saved', real)).rejects.toThrow('room not found')
  await dropCase(b, t)
  expect(await read(t)).toHaveLength(1)
  expect(await readClinic(b)).toEqual([])

  const demo = await newRoom()
  await expect(staff(b, demo, 'prescription_saved', real)).rejects.toThrow('room not found')
  await expect(staff(b, demo, 'clinic_seen', {})).rejects.toThrow('room not found')
  await dropCase(b, demo)
  expect(await read(demo)).toEqual([])
  await add(demo, 'reset', {})
})

test('a rejected first prescription leaves no room behind', async () => {
  const k = await newClinic()
  const t = newToken()
  await expect(staff(k, t, 'prescription_saved', { ...real, budget: 1 })).rejects.toThrow('invalid event')
  expect(await read(t)).toBeNull()
  expect(await readClinic(k)).toEqual([])
  await expect(staff(k, t, 'clinic_seen', {})).rejects.toThrow('room not found')
})

test.each<[string, unknown]>([
  ['price in a medicine', withMed({ price: 1 })],
  ['missing name', withMed({ name: undefined })],
  ['empty name', withMed({ name: '' })],
  ['name with a leading space', withMed({ name: ' Metformin' })],
  ['61 character name', withMed({ name: 'x'.repeat(61) })],
  ['name with a newline', withMed({ name: 'Met\nformin' })],
  ['unknown part', withMed({ part: 'liver' })],
  ['perDay 0', withMed({ perDay: 0 })],
  ['perDay 5', withMed({ perDay: 5 })],
  ['perDay 1.5', withMed({ perDay: 1.5 })],
  ['days 31', withMed({ days: 31 })],
  ['minDays above days', withMed({ minDays: 10, days: 5 })],
  ['13 medicines', { ...real, meds: manyMeds(13) }],
  ['no medicines', { ...real, meds: [] }],
  ['duplicate ids', { ...real, meds: [realMed('bp'), realMed('bp')] }],
  ['id with uppercase', withMed({ id: 'BP' })],
  ['41 character patient', { ...real, patient: 'p'.repeat(41) }],
  ['null patient', { ...real, patient: null }],
  ['numeric patient', { ...real, patient: 5 }],
  ['extra key budget', { ...real, budget: 1 }],
])('a real prescription is rejected: %s', async (_name, payload) => {
  const k = await newClinic()
  const t = newToken()
  await expect(staff(k, t, 'prescription_saved', payload)).rejects.toThrow('invalid event')
  expect(await read(t)).toBeNull()
  expect(await readClinic(k)).toEqual([])
})

test('a bad token on the first save is rejected', async () => {
  const k = await newClinic()
  for (const t of ['abc', 'A'.repeat(32), newToken() + '0']) await expect(staff(k, t, 'prescription_saved', real), t).rejects.toThrow('invalid event')
  await expect(staff(k, null, 'prescription_saved', real)).rejects.toThrow('invalid event')
  expect(await readClinic(k)).toEqual([])
})

test('twelve medicines with 60 accented characters each are accepted', async () => {
  const k = await newClinic()
  const t = newToken()
  await staff(k, t, 'prescription_saved', { ...real, meds: manyMeds(12, { name: 'ñ'.repeat(60) }) })
  expect((await read(t))![0].type).toBe('prescription_saved')
})

test('a clinic holds at most 200 rooms, and an unknown clinic is refused', async () => {
  const k = await newClinic()
  await db.query(`insert into public.rooms (token, clinic) select md5(g::text), $1 from generate_series(1, 200) g`, [k])
  await expect(staff(k, newToken(), 'prescription_saved', real)).rejects.toThrow('clinic is full')
  await expect(staff(newToken(), newToken(), 'prescription_saved', real)).rejects.toThrow('clinic not found')
})

test('sending the same staff event twice stores it once', async () => {
  const k = await newClinic()
  const t = newToken()
  const id = crypto.randomUUID()
  await staff(k, t, 'prescription_saved', real, id)
  await staff(k, t, 'prescription_saved', real, id)
  expect(await read(t)).toHaveLength(1)
})

test('delete_case removes the room and its events', async () => {
  const k = await newClinic()
  const t = newToken()
  await staff(k, t, 'prescription_saved', real)
  await dropCase(k, t)
  expect(await read(t)).toBeNull()
  expect((await db.query('select 1 from public.room_events where room_token = $1', [t])).rows).toEqual([])
  expect(await readClinic(k)).toEqual([])
  await dropCase(k, t)
})

test('a clinic room pings its own topic and the clinic topic', async () => {
  const k = await newClinic()
  const t = newToken()
  const both = [`room:${t}`, `room:${k}`].sort()
  await staff(k, t, 'prescription_saved', real)
  expect(await pings(t, k)).toEqual(both)
  await add(t, 'report_sent', report)
  expect(await pings(t, k)).toEqual([...both, ...both].sort())
  await dropCase(k, t)
  expect(await pings(t, k)).toHaveLength(6)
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
