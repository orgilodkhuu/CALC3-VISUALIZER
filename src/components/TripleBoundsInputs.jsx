import { FormulaInput, NumBox } from './Controls.jsx'
import { num } from '../lib/integrals.js'
import { SYSTEMS, VAR_TEXT } from '../lib/triple.js'

const SYS_LABEL = { rect: 'Rectangular (x, y, z)', cyl: 'Cylindrical (r, θ, z)', sph: 'Spherical (ρ, θ, φ)' }

const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((v, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [v, ...p])))

/**
 * "Your own" solid region, typed as triple iterated-integral bounds (see lib/triple.js):
 * coordinate system (when `systems` offers more than one), order of integration, outer limits (numbers),
 * middle limits (may use the outer variable), inner limits (may use the outer and middle variables).
 */
export default function TripleBoundsInputs({ bounds, systems = ['rect'], onChange }) {
  const B = bounds
  const coords = B.coords ?? 'rect'
  const vars = SYSTEMS[coords].vars
  const [vi, vm, vo] = B.order
  const t = (v) => VAR_TEXT[v]
  const setSystem = (c) => {
    // A new system starts from a simple box in its own variables.
    const start = {
      rect: { order: ['z', 'y', 'x'], outer: [0, 2], middle: ['0', '2'], inner: ['0', '2'] },
      cyl: { order: ['z', 'r', 'theta'], outer: [0, '2pi'], middle: ['0', '2'], inner: ['0', '3'] },
      sph: { order: ['rho', 'phi', 'theta'], outer: [0, '2pi'], middle: ['0', 'pi/2'], inner: ['0', '2'] },
    }[c]
    onChange({ ...B, coords: c, ...start })
  }
  return (
    <>
      {systems.length > 1 && (
        <label className="control">
          <span className="control-row">Coordinates</span>
          <select value={coords} onChange={(e) => setSystem(e.target.value)}>
            {systems.map((s) => (
              <option key={s} value={s}>
                {SYS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="control">
        <span className="control-row">Order of integration</span>
        <select value={B.order.join(' ')} onChange={(e) => onChange({ ...B, order: e.target.value.split(' ') })}>
          {perms(vars).map((p) => (
            <option key={p.join(' ')} value={p.join(' ')}>
              {p.map((v) => `d${t(v)}`).join(' ')}
            </option>
          ))}
        </select>
      </label>
      <div className="control">
        <span className="control-row">Outer: {t(vo)} from … to …</span>
        <div className="two-nums">
          <NumBox label={`${t(vo)} from`} value={num(B.outer[0])} onChange={(v) => onChange({ ...B, outer: [v, B.outer[1]] })} width={64} />
          <NumBox label="to" value={num(B.outer[1])} onChange={(v) => onChange({ ...B, outer: [B.outer[0], v] })} width={64} />
        </div>
      </div>
      {[
        ['middle', 0, `Middle: ${t(vm)} from (may use ${t(vo)})`, vm, [vo]],
        ['middle', 1, `${t(vm)} to`, vm, [vo]],
        ['inner', 0, `Inner: ${t(vi)} from (may use ${t(vo)}, ${t(vm)})`, vi, [vo, vm]],
        ['inner', 1, `${t(vi)} to`, vi, [vo, vm]],
      ].map(([key, k, label, v, use]) => (
        <FormulaInput
          key={key + k}
          label={label}
          prefix={`${v === 'theta' ? '\\theta' : v === 'rho' ? '\\rho' : v === 'phi' ? '\\phi' : v} = `}
          vars={use}
          value={String(B[key][k])}
          onChange={(val) => onChange({ ...B, [key]: k === 0 ? [val, B[key][1]] : [B[key][0], val] })}
          onCompiled={() => {}}
          help={false}
        />
      ))}
    </>
  )
}
