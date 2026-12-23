import { RX_DAYS } from '../types'

interface Props {
  days: number
  /** Doctor's minimum, shown as a lighter fill. */
  min?: number
  light?: boolean
  label: string
}

/** One path for a run of doses. Drawing 30 separate circles per strip makes screen changes stall on a slow phone. */
const doses = (from: number, to: number, r: number) =>
  Array.from({ length: Math.max(0, to - from) }, (_, k) => {
    const i = from + k
    return `M${6 + (i % 15) * 12 - r} ${6 + Math.floor(i / 15) * 12}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
  }).join('')

/** A 30-dose blister strip. Filled doses are days covered. */
export function Strip({ days, min = 0, light, label }: Props) {
  return (
    <div className={light ? 'strip light' : 'strip'} role="img" aria-label={label}>
      <svg viewBox="0 0 180 24">
        <path d={doses(min, RX_DAYS, 4.4)} />
        <path className="min" d={doses(0, min, 4.4)} />
      </svg>
      {/* A window slides over the filled doses, so they appear from the left in one cheap movement. */}
      <div className="fill">
        <svg viewBox="0 0 180 24"><path d={doses(0, Math.min(days, RX_DAYS), 4.8)} /></svg>
      </div>
    </div>
  )
}
