import { useMemo, useRef, useState } from 'react'
import Graph2D, { curveD } from '../components/Graph2D.jsx'
import { Slider, Toggle, ExamplePicker, CustomBox, FormulaInput, NumBox } from '../components/Controls.jsx'
import Tex from '../components/Tex.jsx'
import RichText from '../components/RichText.jsx'
import { compileFormula, partial, fmt } from '../lib/formula.js'

/**
 * Single-variable graphs y = f(x) (Topic 1 review, Topic 25 continuity). Config fields (examples override any):
 *   mode: 'function'    one function four ways: verbal steps, formula, graph with (x, f(x)), table of values
 *         'derivative'  secant from (a, f(a)) to (a + Δx, f(a + Δx)): Δy/Δx next to f′(a)
 *         'integral'    n rectangles Σ f(x_i) Δx next to ∫ f dx (or F(b) − F(a) when `F` is given, with a
 *                       warning when f is not continuous on [a, b])
 *         'ftc'         ∫ g′ dx ≈ Σ (Δy_i/Δx) Δx = Σ Δy_i, the Δy's stacked up: g(b) − g(a)
 *         'continuity'  a point a: limits from the left and right, f(a), slopes from each side; zoom in
 *   f (formula in x) or data: [[x, y], ...] (a table, joined by straight lines), x: [view], y: [view, optional],
 *   point, dx, ab: [a, b], n, F (antiderivative, 'integral'), steps (verbal, 'function'), table (x values),
 *   marks: { filled: [[x, y]], open: [[x, y]] } (dots and holes of a drawn graph), step (slider step).
 * "Your own…": f, the view and [a, b] (a table example starts as x²).
 */
export default function GraphScene({ problem, examples, exampleIndex = 0, onExample, onCustom }) {
  const cfg = problem
  const mode = cfg.mode ?? 'derivative'
  const own = !!cfg.isCustom
  const data = own ? null : cfg.data
  const fText = own ? cfg.f ?? 'x^2' : cfg.f ?? '0'
  const now = useMemo(() => compileFormula(fText, ['x']), [fText])
  const last = useRef(null)
  if (now.ok) last.current = now
  const comp = last.current ?? now
  const fn = useMemo(() => (data ? interp(data) : comp.ok ? (x) => comp.fn(x) : () => NaN), [data, comp])
  const dfn = useMemo(() => {
    if (data || !comp.ok) return null
    const d = partial(comp.node, ['x'], ['x'])
    if (!d) return null
    // A piecewise formula's derivative may not compile cleanly: check it against a difference quotient.
    const probe = [0.37, 1.21, 2.53].find((x) => Number.isFinite(comp.fn(x)))
    if (probe !== undefined) {
      const h = 1e-5
      const num = (comp.fn(probe + h) - comp.fn(probe - h)) / (2 * h)
      if (!(Math.abs(d.fn(probe) - num) < 1e-3 * (1 + Math.abs(num)))) return null
    }
    return d
  }, [data, comp])
  const xr = cfg.x ?? [-5, 5]
  const ab = cfg.ab ?? xr

  const panelTop = (
    <>
      {cfg.caption && (
        <p className="caption">
          <RichText>{cfg.caption}</RichText>
        </p>
      )}
      <ExamplePicker examples={examples} exampleIndex={exampleIndex} onExample={onExample} ownLabel="Your own f…" />
      {own && (
        <CustomBox>
          <FormulaInput label="f(x)" prefix="f(x) = " vars={['x']} value={fText} onChange={(v) => onCustom({ f: v })} onCompiled={() => {}} />
          <div className="control">
            <span className="control-row">View</span>
            <div className="two-nums">
              <NumBox label="x from" value={xr[0]} onChange={(v) => v < xr[1] && onCustom({ x: [v, xr[1]] })} width={56} />
              <NumBox label="to" value={xr[1]} onChange={(v) => v > xr[0] && onCustom({ x: [xr[0], v] })} width={56} />
            </div>
          </div>
          {(mode === 'integral' || mode === 'ftc') && (
            <div className="control">
              <span className="control-row">Interval [a, b]</span>
              <div className="two-nums">
                <NumBox label="a" value={ab[0]} onChange={(v) => v < ab[1] && onCustom({ ab: [v, ab[1]] })} width={56} />
                <NumBox label="b" value={ab[1]} onChange={(v) => v > ab[0] && onCustom({ ab: [ab[0], v] })} width={56} />
              </div>
            </div>
          )}
        </CustomBox>
      )}
      {!own && !data && comp.ok && (
        <div className="current-f">
          <Tex>{`${cfg.fName ?? 'f'}(x) = ${cfg.fTex ?? comp.tex}`}</Tex>
        </div>
      )}
      {data && <ValueTable xs={data.map(([x]) => x)} ys={data.map(([, y]) => y)} name={cfg.fName ?? 'k'} />}
    </>
  )

  const props = { cfg, fn, dfn, comp, data, xr, ab, panelTop, name: cfg.fName ?? (data ? 'k' : 'f') }
  if (mode === 'function') return <FunctionMode {...props} />
  if (mode === 'integral') return <IntegralMode {...props} />
  if (mode === 'ftc') return <FtcMode {...props} />
  if (mode === 'continuity') return <ContinuityMode {...props} />
  return <DerivativeMode {...props} />
}

const C = { f: '#1f4e8c', point: '#e4572e', secant: '#8e44ad', tangent: '#2a9d3c', plus: '#2a9d3c', minus: '#d62839', dx: '#59636e' }
const sig = (v) => (Number.isFinite(v) && Math.abs(v) < 1 && Math.abs(v) > 1e-12 ? String(Number(v.toPrecision(3))) : fmt(v, Math.abs(v) >= 1000 ? 1 : 3))

/** A table joined by straight lines (undefined outside the table). */
function interp(data) {
  const pts = [...data].sort((a, b) => a[0] - b[0])
  return (x) => {
    if (x < pts[0][0] - 1e-12 || x > pts[pts.length - 1][0] + 1e-12) return NaN
    for (let i = 0; i < pts.length - 1; i++)
      if (x <= pts[i + 1][0] + 1e-12) {
        const [x0, y0] = pts[i]
        const [x1, y1] = pts[i + 1]
        return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
      }
    return pts[pts.length - 1][1]
  }
}

/** y view: the config's, else the 2nd–98th percentile of f on [x0, x1], padded (and including 0). */
function useYRange(fn, xr, cfgY, extra = []) {
  return useMemo(() => {
    if (cfgY) return cfgY
    const v = []
    for (let i = 0; i <= 400; i++) {
      const y = fn(xr[0] + ((xr[1] - xr[0]) * i) / 400)
      if (Number.isFinite(y)) v.push(y)
    }
    v.push(0, ...extra)
    v.sort((a, b) => a - b)
    let lo = v[Math.floor(v.length * 0.02)]
    let hi = v[Math.ceil(v.length * 0.98) - 1]
    if (!(hi - lo > 1e-9)) (lo -= 1), (hi += 1)
    const pad = 0.1 * (hi - lo)
    return [lo - pad, hi + pad]
  }, [fn, xr[0], xr[1], cfgY, extra.join()]) // eslint-disable-line react-hooks/exhaustive-deps
}

// Gauss–Legendre on many panels (∫ of a smooth f).
const GX = [-0.906179845938664, -0.538469310105683, 0, 0.538469310105683, 0.906179845938664]
const GW = [0.236926885056189, 0.478628670499366, 0.568888888888889, 0.478628670499366, 0.236926885056189]
function integrate(f, a, b, panels = 200) {
  let s = 0
  const h = (b - a) / panels
  for (let p = 0; p < panels; p++) for (let k = 0; k < 5; k++) s += GW[k] * f(a + (p + 0.5 + GX[k] / 2) * h)
  return (s * h) / 2
}

/** Where f blows up or is undefined on [a, b] (first such x), or null. */
function breakPoint(fn, a, b, n = 4000) {
  let prev = null
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n
    const y = fn(x)
    if (!Number.isFinite(y) || Math.abs(y) > 1e6) return x
    if (prev !== null && Math.abs(y - prev) > 1e3 * (1 + Math.abs(prev)) * ((b - a) / n)) return x
    prev = y
  }
  return null
}

function Layout({ readout, graph, panel, hint }) {
  return (
    <div className="explorer">
      <div className="stage">
        <div className="graph-stage">
          <div className="graph-readout">{readout}</div>
          <div className="graph-box">{graph}</div>
          {hint && <div className="viewer-hint">{hint}</div>}
        </div>
      </div>
      <aside className="panel">{panel}</aside>
    </div>
  )
}

const Dot = ({ s, p, color = C.point, open = false, r = 7 }) =>
  Number.isFinite(p[1]) ? <circle cx={s.x(p[0])} cy={s.y(p[1])} r={r} fill={open ? '#fff' : color} stroke={color} strokeWidth={3} /> : null

function Marks({ s, marks }) {
  if (!marks) return null
  return (
    <>
      {(marks.open ?? []).map((p, i) => (
        <Dot key={`o${i}`} s={s} p={p} color={C.f} open />
      ))}
      {(marks.filled ?? []).map((p, i) => (
        <Dot key={`f${i}`} s={s} p={p} color={C.f} />
      ))}
    </>
  )
}

function Curve({ s, fn, xr, data, color = C.f }) {
  return (
    <>
      <path d={curveD(fn, xr[0], xr[1], s, 900)} fill="none" stroke={color} strokeWidth={3.5} />
      {data && data.map(([x, y]) => <Dot key={x} s={s} p={[x, y]} color={color} r={5} />)}
    </>
  )
}

/* ------------------------------------------------------------------ a function four ways */

function FunctionMode({ cfg, fn, comp, xr, panelTop, name }) {
  const [x, setX] = useState(cfg.point ?? 1)
  const yr = useYRange(fn, xr, cfg.y)
  const y = fn(x)
  const table = cfg.table ?? [-2, -1, 0, 1, 2]
  return (
    <Layout
      readout={
        <div className="result big-result">
          <Tex>{`x = ${fmt(x, 2)} \\;\\longrightarrow\\; ${name}(x) = ${Number.isFinite(y) ? sig(y) : '\\text{undefined}'}`}</Tex>
        </div>
      }
      graph={
        <Graph2D xr={xr} yr={yr}>
          {(s) => (
            <>
              <Curve s={s} fn={fn} xr={xr} />
              {Number.isFinite(y) && (
                <>
                  <line x1={s.x(x)} x2={s.x(x)} y1={s.y(0)} y2={s.y(y)} stroke={C.dx} strokeDasharray="6 5" strokeWidth={2} />
                  <line x1={s.x(0)} x2={s.x(x)} y1={s.y(y)} y2={s.y(y)} stroke={C.dx} strokeDasharray="6 5" strokeWidth={2} />
                  <Dot s={s} p={[x, y]} />
                  <text x={s.x(x) + 12} y={s.y(y) - 12} className="vec-label small" fill={C.point}>
                    (x, {name}(x))
                  </text>
                </>
              )}
            </>
          )}
        </Graph2D>
      }
      panel={
        <>
          {panelTop}
          {cfg.steps && !cfg.isCustom && (
            <div className="verbal">
              {cfg.steps.map((st, i) => (
                <FragmentRow key={i} n={i + 1} text={st} />
              ))}
            </div>
          )}
          <Slider label="Input x" value={x} min={xr[0]} max={xr[1]} step={cfg.step ?? 0.1} onChange={setX} format={(v) => fmt(v, 2)} />
          {comp.ok && <ValueTable xs={table} ys={table.map(fn)} name={name} />}
        </>
      }
    />
  )
}

/** Two-row table: x and the function's values. */
function ValueTable({ xs, ys, name }) {
  return (
    <div className="value-wrap">
      <table className="value-table">
        <tbody>
          <tr>
            <th>x</th>
            {xs.map((x, i) => (
              <td key={i}>{fmt(x, 2)}</td>
            ))}
          </tr>
          <tr>
            <th>{name}(x)</th>
            {ys.map((y, i) => (
              <td key={i}>{Number.isFinite(y) ? sig(y) : '—'}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

const FragmentRow = ({ n, text }) => (
  <>
    <span style={{ fontWeight: 700 }}>{n}.</span>
    <span>{text}</span>
  </>
)

/* ------------------------------------------------------------------ derivative: Δy/Δx */

function DerivativeMode({ cfg, fn, dfn, data, xr, panelTop, name }) {
  const spacing = data ? data[1][0] - data[0][0] : null
  const [a, setA] = useState(cfg.point ?? (xr[0] + xr[1]) / 2)
  const [dx, setDx] = useState(cfg.dx ?? (spacing ?? 1))
  const [tangent, setTangent] = useState(true)
  const yr = useYRange(fn, xr, cfg.y)
  const fa = fn(a)
  const fb = fn(a + dx)
  const dy = fb - fa
  const slope = dy / dx
  const exact = dfn ? dfn.fn(a) : NaN
  const line = (m) => (x) => fa + m * (x - a)
  const ok = Number.isFinite(fa) && Number.isFinite(fb)
  return (
    <Layout
      readout={
        <>
          <div className="result">
            <Tex>{`\\Delta x = ${sig(dx)}, \\quad \\Delta y = ${name}(${fmt(a + dx, 3)}) - ${name}(${fmt(a, 3)}) = ${sig(dy)}`}</Tex>
          </div>
          <div className="result big-result" style={{ color: C.secant }}>
            <Tex>{`\\frac{\\Delta y}{\\Delta x} = ${sig(slope)}`}</Tex>
          </div>
          {Number.isFinite(exact) && (
            <div className="result" style={{ color: C.tangent }}>
              <Tex>{`${name}'(${fmt(a, 3)}) = ${sig(exact)}`}</Tex>
            </div>
          )}
          <div className="help">{data ? 'From a table, Δx can only be a step of the table: Δy/Δx is the best estimate of the slope.' : 'Shrink Δx: the secant turns into the tangent, and Δy/Δx → the derivative.'}</div>
        </>
      }
      graph={
        <Graph2D xr={xr} yr={yr}>
          {(s) => (
            <>
              <Curve s={s} fn={fn} xr={xr} data={data} />
              {tangent && Number.isFinite(exact) && <path d={curveD(line(exact), xr[0], xr[1], s, 2)} stroke={C.tangent} strokeWidth={2.5} strokeDasharray="8 6" fill="none" />}
              {ok && (
                <>
                  <path d={curveD(line(slope), xr[0], xr[1], s, 2)} stroke={C.secant} strokeWidth={3} fill="none" />
                  <line x1={s.x(a)} x2={s.x(a + dx)} y1={s.y(fa)} y2={s.y(fa)} stroke={C.dx} strokeWidth={3} />
                  <line x1={s.x(a + dx)} x2={s.x(a + dx)} y1={s.y(fa)} y2={s.y(fb)} stroke={dy >= 0 ? C.plus : C.minus} strokeWidth={4} />
                  <text x={(s.x(a) + s.x(a + dx)) / 2} y={s.y(fa) + (dy >= 0 ? 24 : -12)} textAnchor="middle" className="vec-label small" fill={C.dx}>
                    Δx
                  </text>
                  <text x={s.x(a + dx) + 10} y={(s.y(fa) + s.y(fb)) / 2 + 6} className="vec-label small" fill={dy >= 0 ? C.plus : C.minus}>
                    Δy
                  </text>
                  <Dot s={s} p={[a + dx, fb]} color={C.secant} r={6} />
                </>
              )}
              <Dot s={s} p={[a, fa]} />
            </>
          )}
        </Graph2D>
      }
      panel={
        <>
          {panelTop}
          <Slider label="Point a" value={a} min={data ? data[0][0] : xr[0]} max={data ? data[data.length - 1][0] - spacing : xr[1]} step={spacing ?? cfg.step ?? 0.05} onChange={setA} format={(v) => fmt(v, 2)} />
          <Slider label="Δx" value={dx} min={spacing ?? 0.01} max={spacing ? spacing * 4 : 2} step={spacing ?? 0.01} onChange={setDx} format={(v) => fmt(v, 2)} />
          <details className="more">
            <summary>More</summary>
            {dfn && <Toggle label="Tangent line" checked={tangent} onChange={setTangent} />}
            {dfn && (
              <div className="current-f">
                <Tex>{`${name}'(x) = ${dfn.tex}`}</Tex>
              </div>
            )}
            {Number.isFinite(exact) && (
              <div className="help">
                Estimate the other way: Δy ≈ {name}′(a) · Δx = {sig(exact * dx)} (true Δy = {sig(dy)}).
              </div>
            )}
          </details>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ integral: Σ f(x_i) Δx */

function IntegralMode({ cfg, fn, data, xr, ab, panelTop, name }) {
  const [a, b] = ab
  const dataX = data ? data.map(([x]) => x).filter((x) => x >= a - 1e-9 && x <= b + 1e-9) : null
  const [nUser, setN] = useState(cfg.n ?? 4)
  const n = dataX ? dataX.length - 1 : nUser
  const [rule, setRule] = useState(cfg.rule ?? 'left')
  const yr = useYRange(fn, xr, cfg.y)
  const dx = (b - a) / n
  const rects = useMemo(() => {
    const out = []
    for (let i = 0; i < n; i++) {
      const x0 = a + i * dx
      const xi = rule === 'left' ? x0 : rule === 'right' ? x0 + dx : x0 + dx / 2
      out.push({ x0, xi, y: fn(xi) })
    }
    return out
  }, [fn, a, dx, n, rule])
  const sum = rects.reduce((t, r) => t + (Number.isFinite(r.y) ? r.y * dx : NaN), 0)
  const infinite = rects.find((r) => !Number.isFinite(r.y) || Math.abs(r.y) > 1e12)
  const brk = useMemo(() => (data ? null : breakPoint(fn, a, b)), [fn, a, b, data])
  const Fc = useMemo(() => (cfg.F && !cfg.isCustom ? compileFormula(cfg.F, ['x']) : null), [cfg.F, cfg.isCustom])
  const ftc = Fc?.ok ? Fc.fn(b) - Fc.fn(a) : NaN
  const exact = useMemo(() => (brk === null ? (data ? integrate(fn, a, b, 400) : integrate(fn, a, b)) : NaN), [fn, a, b, brk, data])
  return (
    <Layout
      readout={
        <>
          <div className="result big-result" style={{ color: C.point }}>
            <Tex>{`\\sum_{i=1}^{${n}} ${name}(x_i)\\,\\Delta x = ${infinite ? `\\infty \\text{ (the rectangle at } x = ${fmt(infinite.xi, 3)} \\text{ is infinitely tall)}` : sig(sum)} \\quad (\\Delta x = ${sig(dx)})`}</Tex>
          </div>
          {brk === null ? (
            <div className="result big-result" style={{ color: C.f }}>
              <Tex>{`${data ? '\\text{straight lines: }' : ''}\\int_{${fmt(a, 3)}}^{${fmt(b, 3)}} ${name}(x)\\,dx ${data ? '\\approx' : '='} ${sig(exact)}`}</Tex>
            </div>
          ) : (
            <div className="check-no">
              {name} is not continuous on [{fmt(a, 3)}, {fmt(b, 3)}]: it blows up near x = {fmt(brk, 2)}. More rectangles: the sum keeps growing.
            </div>
          )}
          {Number.isFinite(ftc) && (
            <div className="result" style={{ color: brk === null ? C.tangent : C.minus }}>
              <Tex>{`F(${fmt(b, 3)}) - F(${fmt(a, 3)}) = ${sig(ftc)}, \\quad F(x) = ${Fc.tex}${brk === null ? '' : '\\quad \\text{(the FTC does not apply)}'}`}</Tex>
            </div>
          )}
          {brk === null && <div className="help">Green rectangles add, red ones subtract. More rectangles: the sum gets closer to the integral.</div>}
        </>
      }
      graph={
        <Graph2D xr={xr} yr={yr}>
          {(s) => (
            <>
              {rects.map((r, i) =>
                Number.isFinite(r.y) ? (
                  <g key={i}>
                    <rect
                      x={s.x(r.x0)}
                      width={Math.max(0.5, s.x(r.x0 + dx) - s.x(r.x0))}
                      y={s.y(Math.max(0, r.y))}
                      height={Math.abs(s.y(r.y) - s.y(0))}
                      fill={r.y >= 0 ? C.plus : C.minus}
                      fillOpacity={0.28}
                      stroke={r.y >= 0 ? C.plus : C.minus}
                      strokeWidth={n > 60 ? 0.5 : 1.5}
                    />
                    {n <= 40 && <circle cx={s.x(r.xi)} cy={s.y(r.y)} r={4} fill={C.point} />}
                  </g>
                ) : null,
              )}
              <Curve s={s} fn={fn} xr={xr} data={data} />
              {brk !== null && <line x1={s.x(brk)} x2={s.x(brk)} y1={0} y2={9999} stroke={C.minus} strokeDasharray="6 6" strokeWidth={2} />}
            </>
          )}
        </Graph2D>
      }
      panel={
        <>
          {panelTop}
          {!dataX && <Slider label="Rectangles (n)" value={nUser} min={1} max={cfg.maxN ?? 100} step={1} onChange={setN} />}
          {dataX && <div className="help">From the table: Δx = {sig(dx)}, so n = {n}.</div>}
          <details className="more">
            <summary>More</summary>
            <label className="control">
              <span className="control-row">Height of each rectangle</span>
              <select value={rule} onChange={(e) => setRule(e.target.value)}>
                <option value="left">left end x_i</option>
                <option value="right">right end</option>
                {!dataX && <option value="mid">middle</option>}
              </select>
            </label>
          </details>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ FTC: Σ Δy = g(b) − g(a) */

function FtcMode({ cfg, fn, dfn, data, xr, ab, panelTop, name }) {
  const [a, b] = ab
  const dataX = data ? data.map(([x]) => x).filter((x) => x >= a - 1e-9 && x <= b + 1e-9) : null
  const [nUser, setN] = useState(cfg.n ?? 4)
  const n = dataX ? dataX.length - 1 : nUser
  const yr = useYRange(fn, xr, cfg.y)
  const dx = (b - a) / n
  const xs = Array.from({ length: n + 1 }, (_, i) => a + i * dx)
  const ys = xs.map(fn)
  const steps = xs.slice(0, -1).map((x, i) => ({ x, y0: ys[i], y1: ys[i + 1], dy: ys[i + 1] - ys[i] }))
  const sum = steps.reduce((t, st) => t + st.dy, 0)
  const diff = fn(b) - fn(a)
  const exact = useMemo(() => (dfn ? integrate(dfn.fn, a, b) : NaN), [dfn, a, b])
  const terms =
    n <= 4
      ? steps.map((st) => `(${sig(st.y1)} - ${sig(st.y0)})`).join(' + ')
      : `${steps
          .slice(0, 2)
          .map((st) => `(${sig(st.y1)} - ${sig(st.y0)})`)
          .join(' + ')} + \\cdots + (${sig(steps[n - 1].y1)} - ${sig(steps[n - 1].y0)})`
  return (
    <Layout
      readout={
        <>
          <div className="result">
            <Tex>{`\\sum_{i=1}^{${n}} \\frac{\\Delta y_i}{\\Delta x}\\,\\Delta x = \\sum \\Delta y_i = ${terms}`}</Tex>
          </div>
          <div className="result big-result" style={{ color: C.point }}>
            <Tex>{`\\sum \\Delta y_i = ${sig(sum)} = ${name}(${fmt(b, 3)}) - ${name}(${fmt(a, 3)}) = ${sig(diff)}`}</Tex>
          </div>
          {Number.isFinite(exact) && (
            <div className="result" style={{ color: C.f }}>
              <Tex>{`\\int_{${fmt(a, 3)}}^{${fmt(b, 3)}} ${name}'(x)\\,dx = ${sig(exact)}`}</Tex>
            </div>
          )}
          <div className="help">Each piece adds its rise Δy. Inside points appear once with + and once with −, so only {name}(b) − {name}(a) is left, for any n.</div>
        </>
      }
      graph={
        <Graph2D xr={xr} yr={yr}>
          {(s) => (
            <>
              <Curve s={s} fn={fn} xr={xr} data={data} />
              {steps.map((st, i) =>
                Number.isFinite(st.y0) && Number.isFinite(st.y1) ? (
                  <g key={i}>
                    <line x1={s.x(st.x)} x2={s.x(st.x + dx)} y1={s.y(st.y0)} y2={s.y(st.y0)} stroke={C.dx} strokeWidth={2} strokeDasharray="6 5" />
                    <line x1={s.x(st.x + dx)} x2={s.x(st.x + dx)} y1={s.y(st.y0)} y2={s.y(st.y1)} stroke={st.dy >= 0 ? C.plus : C.minus} strokeWidth={5} />
                  </g>
                ) : null,
              )}
              <line x1={s.x(b) + 14} x2={s.x(b) + 14} y1={s.y(fn(a))} y2={s.y(fn(b))} stroke={C.point} strokeWidth={6} />
              <text x={s.x(b) + 22} y={(s.y(fn(a)) + s.y(fn(b))) / 2} className="vec-label small" fill={C.point}>
                {name}(b) − {name}(a)
              </text>
              {xs.map((x, i) => (
                <Dot key={i} s={s} p={[x, ys[i]]} color={i === 0 || i === n ? C.point : C.f} r={i === 0 || i === n ? 7 : 4} />
              ))}
            </>
          )}
        </Graph2D>
      }
      panel={
        <>
          {panelTop}
          {!dataX && <Slider label="Pieces (n)" value={nUser} min={1} max={40} step={1} onChange={setN} />}
          {dataX && <div className="help">From the table: Δx = {sig(dx)}, so n = {n}.</div>}
          {dfn && (
            <details className="more">
              <summary>More</summary>
              <div className="current-f">
                <Tex>{`${name}'(x) = ${dfn.tex}`}</Tex>
              </div>
            </details>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ continuity and differentiability */

function ContinuityMode({ cfg, fn, xr, panelTop, name }) {
  const [a, setA] = useState(cfg.point ?? 0)
  const [zoom, setZoom] = useState(0) // log2 of the magnification
  const full = useYRange(fn, xr, cfg.y)
  // One-sided limits: f a tiny step away. Not smaller than 1e-9: math.js treats numbers within 1e-12
  // (relative) as equal, so a closer step would land back on a hole or a jump.
  const h = 1e-9
  const fa = fn(a)
  const L = fn(a - h)
  const R = fn(a + h)
  const tol = (v) => 1e-2 * (1 + Math.abs(v))
  const defined = Number.isFinite(fa)
  const contL = defined && Number.isFinite(L) && Math.abs(L - fa) < tol(fa)
  const contR = defined && Number.isFinite(R) && Math.abs(R - fa) < tol(fa)
  const continuous = contL && contR
  const hs = 1e-5
  const sL = (fa - fn(a - hs)) / hs
  const sR = (fn(a + hs) - fa) / hs
  const sL2 = (fa - fn(a - hs / 10)) / (hs / 10)
  const sR2 = (fn(a + hs / 10) - fa) / (hs / 10)
  const settled = (u, v) => Math.abs(u - v) < 1e-2 * (1 + Math.abs(v))
  const slopesOk = continuous && settled(sL, sL2) && settled(sR, sR2) && Math.abs(sL) < 1e4 && Math.abs(sR) < 1e4
  const differentiable = slopesOk && Math.abs(sL - sR) < 1e-2 * (1 + Math.abs(sL) + Math.abs(sR))
  // Zoom around (a, f(a)).
  const m = 2 ** zoom
  const cx = a
  const cy = defined ? fa : (full[0] + full[1]) / 2
  const hw = (xr[1] - xr[0]) / 2 / m
  const hh = (full[1] - full[0]) / 2 / m
  const vx = zoom > 0 ? [cx - hw, cx + hw] : xr
  const vy = zoom > 0 ? [cy - hh, cy + hh] : full
  const lim = (v, ok) => (Number.isFinite(v) && Math.abs(v) < 1e6 ? sig(v) : ok === false ? '\\pm\\infty' : '\\text{none}')
  const slopeText = (v) => (Math.abs(v) >= 1e4 || !Number.isFinite(v) ? '\\text{vertical}' : sig(v))
  return (
    <Layout
      readout={
        <>
          <div className="result">
            <Tex>{`\\lim_{x\\to a^-} ${name}(x) = ${lim(L, false)}, \\quad \\lim_{x\\to a^+} ${name}(x) = ${lim(R, false)}, \\quad ${name}(a) = ${defined ? sig(fa) : '\\text{undefined}'}`}</Tex>
          </div>
          <div className={continuous ? 'check-yes' : 'check-no'}>{continuous ? `Continuous at a = ${fmt(a, 2)}.` : `Not continuous at a = ${fmt(a, 2)}: ${!defined ? `${name}(a) is not defined.` : !Number.isFinite(L) || !Number.isFinite(R) || Math.abs(L) > 1e6 || Math.abs(R) > 1e6 ? 'it blows up.' : Math.abs(L - R) > tol(R) ? 'it jumps.' : `the limit is not ${name}(a) (a hole).`}`}</div>
          {continuous && (
            <div className="result">
              <Tex>{`\\text{slope from the left} = ${slopeText(sL)}, \\quad \\text{from the right} = ${slopeText(sR)}`}</Tex>
            </div>
          )}
          <div className={differentiable ? 'check-yes' : 'check-no'}>
            {differentiable ? 'Differentiable: zoom in and the graph looks like a straight line.' : continuous ? 'Not differentiable: the two sides have different slopes (a corner or a vertical tangent).' : 'Not differentiable (not even continuous).'}
          </div>
        </>
      }
      graph={
        <Graph2D xr={vx} yr={vy}>
          {(s) => (
            <>
              <path d={curveD(fn, vx[0], vx[1], s, 2000)} fill="none" stroke={C.f} strokeWidth={3.5} />
              {zoom === 0 && <Marks s={s} marks={cfg.marks} />}
              <line x1={s.x(a)} x2={s.x(a)} y1={0} y2={9999} stroke={C.point} strokeWidth={1.5} strokeDasharray="5 5" />
              {continuous && slopesOk && Math.abs(sL) < 1e4 && <path d={curveD((x) => fa + sL * (x - a), Math.max(vx[0], a - hw * 0.6), a, s, 2)} stroke={C.secant} strokeWidth={3} fill="none" />}
              {continuous && slopesOk && Math.abs(sR) < 1e4 && <path d={curveD((x) => fa + sR * (x - a), a, Math.min(vx[1], a + hw * 0.6), s, 2)} stroke={C.tangent} strokeWidth={3} fill="none" />}
              {defined && <Dot s={s} p={[a, fa]} />}
            </>
          )}
        </Graph2D>
      }
      panel={
        <>
          {panelTop}
          <Slider label="Point a" value={a} min={xr[0]} max={xr[1]} step={cfg.step ?? 0.25} onChange={setA} format={(v) => fmt(v, 2)} />
          <Slider label="Zoom in at a" value={zoom} min={0} max={10} step={1} onChange={setZoom} format={(v) => `${2 ** v}×`} />
          <div className="help">Purple: the slope from the left. Green: from the right.</div>
        </>
      }
    />
  )
}
