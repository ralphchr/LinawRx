import { expect, test } from 'vitest'
import { formatPeso, parsePeso } from './money'

test('parsePeso accepts plain, decimal, comma, spaced and ₱ input', () => {
  expect(parsePeso('3')).toBe(300)
  expect(parsePeso('3.5')).toBe(350)
  expect(parsePeso('3.50')).toBe(350)
  expect(parsePeso('0.5')).toBe(50)
  expect(parsePeso('1,000')).toBe(100000)
  expect(parsePeso('  ₱ 12.05 ')).toBe(1205)
  expect(parsePeso('₱1,234.56')).toBe(123456)
})

test('parsePeso rejects bad input', () => {
  for (const bad of ['', '   ', '₱', '-3', '3.505', 'abc', '3a', '.5', '3.', '1,00', '1,0000', '1 000']) {
    expect(parsePeso(bad), bad).toBeNull()
  }
})

test('parsePeso caps at ₱1,000,000', () => {
  expect(parsePeso('1000000')).toBe(100000000)
  expect(parsePeso('1,000,000')).toBe(100000000)
  expect(parsePeso('1000000.01')).toBeNull()
  expect(parsePeso('99999999999999999999')).toBeNull()
})

test('formatPeso', () => {
  expect(formatPeso(49200)).toBe('₱492')
  expect(formatPeso(350)).toBe('₱3.50')
  expect(formatPeso(100000)).toBe('₱1,000')
  expect(formatPeso(0)).toBe('₱0')
  expect(formatPeso(5)).toBe('₱0.05')
  expect(formatPeso(123456)).toBe('₱1,234.56')
})
