import type { Centavos } from '../types'

const MAX: Centavos = 100_000_000
const PESO = /^(\d{1,3}(,\d{3})+|\d+)(\.(\d{1,2}))?$/

export function parsePeso(text: string): Centavos | null {
  const m = PESO.exec(text.trim().replace(/^₱\s*/, ''))
  if (!m) return null
  const whole = Number(m[1].replace(/,/g, ''))
  const centavos = whole * 100 + Number((m[4] ?? '').padEnd(2, '0'))
  return centavos > MAX ? null : centavos
}

export function formatPeso(c: Centavos): string {
  const pesos = Math.trunc(c / 100).toLocaleString('en-US')
  const rest = c % 100
  return '₱' + pesos + (rest === 0 ? '' : '.' + String(rest).padStart(2, '0'))
}
