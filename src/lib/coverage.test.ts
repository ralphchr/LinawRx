import { expect, test } from 'vitest'
import { addDays, coveredThrough, daysBetween, todayManila, totalTablets } from './coverage'

test('addDays crosses month and year ends', () => {
  expect(addDays('2026-12-29', 20)).toBe('2027-01-18')
  expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  expect(addDays('2026-12-25', 0)).toBe('2026-12-25')
})

test('addDays goes from Feb 28 to Mar 1 in 2027 (not a leap year)', () => {
  expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
})

test('daysBetween', () => {
  expect(daysBetween('2026-12-25', '2026-12-25')).toBe(0)
  expect(daysBetween('2026-12-29', '2027-01-18')).toBe(20)
  expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1)
  expect(daysBetween('2027-01-02', '2026-12-31')).toBe(-2)
})

test('todayManila uses the Manila calendar date', () => {
  expect(todayManila(new Date('2026-12-24T17:00:00Z'))).toBe('2026-12-25')
  expect(todayManila(new Date('2026-12-24T15:59:00Z'))).toBe('2026-12-24')
})

test('coveredThrough is null without purchases', () => {
  expect(coveredThrough([])).toBeNull()
  expect(coveredThrough([{ date: '2026-12-29', tablets: 0 }])).toBeNull()
})

test('21 tablets bought Dec 29 cover through Jan 18', () => {
  expect(coveredThrough([{ date: '2026-12-29', tablets: 21 }])).toBe('2027-01-18')
})

test('9 more bought by Jan 19 cover through Jan 27', () => {
  const first = { date: '2026-12-29', tablets: 21 }
  expect(coveredThrough([first, { date: '2027-01-19', tablets: 9 }])).toBe('2027-01-27')
  expect(coveredThrough([first, { date: '2027-01-18', tablets: 9 }])).toBe('2027-01-27')
})

test('9 more bought Jan 25 restart coverage on the purchase date', () => {
  const purchases = [
    { date: '2026-12-29', tablets: 21 },
    { date: '2027-01-25', tablets: 9 },
  ]
  expect(coveredThrough(purchases)).toBe('2027-02-02')
})

test('coveredThrough sorts without mutating and ignores empty purchases', () => {
  const purchases = [
    { date: '2027-01-19', tablets: 9 },
    { date: '2027-01-01', tablets: 0 },
    { date: '2026-12-29', tablets: 21 },
  ]
  const copy = structuredClone(purchases)
  expect(coveredThrough(purchases)).toBe('2027-01-27')
  expect(purchases).toEqual(copy)
})

test('a purchase on the same day as the end extends from the next day', () => {
  expect(
    coveredThrough([
      { date: '2027-02-26', tablets: 3 },
      { date: '2027-02-28', tablets: 2 },
    ]),
  ).toBe('2027-03-02')
})

test('totalTablets sums purchases', () => {
  expect(totalTablets([])).toBe(0)
  expect(totalTablets([{ date: '2026-12-29', tablets: 21 }, { date: '2027-01-19', tablets: 9 }])).toBe(30)
})
