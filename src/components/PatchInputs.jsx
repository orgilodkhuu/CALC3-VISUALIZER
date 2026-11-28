import { FormulaInput, NumBox, Toggle } from './Controls.jsx'
import { num } from '../lib/integrals.js'

/**
 * "Your own" surface: for each patch, r(s, t) = (x, y, z) and the s and t limits (numbers like 2pi),
 * plus "Flip the orientation" (ΔA = v × u). Writes the whole list with onChange(specs).
 */
export default function PatchInputs({ specs, onChange }) {
  const set = (k, patch) => onChange(specs.map((p, j) => (j === k ? { ...p, ...patch } : p)))
  return specs.map((p, k) => (
    <div key={k} className="patch-inputs">
      {specs.length > 1 && <div className="patch-name">{p.name ?? `Piece ${k + 1}`}</div>}
      {['x', 'y', 'z'].map((c, i) => (
        <FormulaInput
          key={c}
          label={`${c}(s, t)`}
          prefix={`${c} = `}
          vars={['s', 't']}
          value={String(p.r[i])}
          onChange={(v) => set(k, { r: p.r.map((q, j) => (j === i ? v : q)) })}
          onCompiled={() => {}}
          help={k === 0 && i === 0}
        />
      ))}
      {['s', 't'].map((v) => (
        <div key={v} className="control">
          <div className="two-nums">
            <NumBox label={`${v} from`} value={num(p[v][0])} onChange={(x) => set(k, { [v]: [x, p[v][1]] })} width={64} />
            <NumBox label="to" value={num(p[v][1])} onChange={(x) => set(k, { [v]: [p[v][0], x] })} width={64} />
          </div>
        </div>
      ))}
      <Toggle label="Flip the orientation (ΔA = v × u)" checked={!!p.flip} onChange={(f) => set(k, { flip: f })} />
    </div>
  ))
}
