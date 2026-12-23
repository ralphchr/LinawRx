import type { Day } from '../types'

const utc = (day: Day) => new Date(`${day}T00:00:00Z`)
const en = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const fil = new Intl.DateTimeFormat('fil-PH', { month: 'long', day: 'numeric', timeZone: 'UTC' })

export const dayEn = (day: Day) => en.format(utc(day))
export const dayFil = (day: Day) => fil.format(utc(day))
