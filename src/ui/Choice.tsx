interface Props<T extends string> {
  name: string
  legend: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

/** Segmented radio group with a sliding glass thumb. */
export function Choice<T extends string>({ name, legend, value, options, onChange }: Props<T>) {
  return (
    <fieldset className="switch" style={{ '--n': options.length, '--i': options.findIndex((o) => o.value === value) }}>
      <legend className="sr">{legend}</legend>
      <span className="thumb" />
      {options.map((o) => (
        <label key={o.value} className={o.value === value ? 'on' : undefined}>
          <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  )
}
