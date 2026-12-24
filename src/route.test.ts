import { expect, test, vi } from 'vitest'

vi.mock('./ui/motion', () => ({ goTo: () => {} }))
const { clinicHash, demoHash, parseRoute, patientHash } = await import('./route')

const a = 'a'.repeat(32)
const b = 'b'.repeat(32)

test('every link opens its own page', () => {
  expect(parseRoute(demoHash(a, 'clinic'))).toEqual({ page: 'demo', token: a, role: 'clinic' })
  expect(parseRoute(patientHash(a))).toEqual({ page: 'patient', token: a })
  expect(parseRoute(clinicHash(a))).toEqual({ page: 'clinic', clinic: a, token: null })
  expect(parseRoute(clinicHash(a, b))).toEqual({ page: 'clinic', clinic: a, token: b })
})

test('anything else opens the start page', () => {
  for (const hash of ['', '#/', '#/p/short', `#/c/${a}/`, `#/p/${a}/doctor`, `#/r/${a}/admin`]) expect(parseRoute(hash), hash).toEqual({ page: 'start' })
})
