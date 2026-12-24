import type { BodyPart } from '../types'

/** Original drawing. Shown first, and whenever 3D can't load. */
export function FlatBody({ part, label }: { part: BodyPart | null; label: string }) {
  const lit = (p: BodyPart) => ({ 'data-lit': part === p })
  return (
    <svg viewBox="30 8 240 292" role="img" aria-label={label}>
      <path className="shell" d="M150 16C132 16 122 30 122 48C122 62 128 72 136 79L136 92C136 101 129 105 118 109L92 118C74 125 66 138 63 156L48 262C47 274 62 276 64 264L82 176C86 200 90 214 90 232C89 256 86 274 86 302L214 302C214 274 211 256 210 232C210 214 214 200 218 176L236 264C238 276 253 274 252 262L237 156C234 138 226 125 208 118L182 109C171 105 164 101 164 92L164 79C172 72 178 62 178 48C178 30 168 16 150 16Z" />
      <g className={part ? 'dimmed' : undefined}>
        <g {...lit('vessels')}>
          <path className="vessel" d="M150 144V252M150 252C146 268 128 274 122 300M150 252C154 268 172 274 178 300" />
          <path className="vessel" style={{ strokeWidth: 3 }} d="M150 140C148 118 142 108 142 88L140 52M150 140C152 118 158 108 158 88L160 52M150 134C128 116 92 124 80 148L58 256M150 134C172 116 208 124 220 148L242 256" />
          <path className="vessel" style={{ strokeWidth: 2.5 }} d="M150 212H130M150 212H170M150 192C136 186 116 190 106 176M150 192C164 186 184 190 194 176" />
        </g>
        <g {...lit('heart')}>
          <path className="organ" d="M147 146C143 134 153 126 161 132C171 124 186 132 185 148C184 166 171 180 160 184C149 177 140 160 147 146Z" />
          <path className="organ" d="M155 133C154 122 160 117 167 119C172 121 172 127 169 131" style={{ fill: 'none', strokeWidth: 5, strokeLinecap: 'round' }} />
        </g>
        <g {...lit('kidneys')}>
          <path className="organ" d="M128 200C116 197 108 208 110 220C112 234 124 240 130 233C134 228 128 223 129 217C130 211 136 203 128 200Z" />
          <path className="organ" d="M172 200C184 197 192 208 190 220C188 234 176 240 170 233C166 228 172 223 171 217C170 211 164 203 172 200Z" />
        </g>
      </g>
    </svg>
  )
}
