import { RX_DAYS } from '../types'

interface Props {
  days: number
  /** Doctor's minimum, shown as a lighter fill. */
  min?: number
  light?: boolean
  label: string
}

/** A 30-dose blister strip. Filled doses are days covered. */
export function Strip({ days, min = 0, light, label }: Props) {
  return (
    <svg className={light ? 'strip light' : 'strip'} viewBox="0 0 180 24" role="img" aria-label={label}>
      {Array.from({ length: RX_DAYS }, (_, i) => (
        <circle
          key={i}
          className={i < days ? 'in' : i < min ? 'min' : undefined}
          style={i < days ? { animationDelay: `${i * 14}ms` } : undefined}
          cx={6 + (i % 15) * 12}
          cy={6 + Math.floor(i / 15) * 12}
          r={4.4}
        />
      ))}
    </svg>
  )
}
