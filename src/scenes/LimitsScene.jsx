import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import Viewer3D from '../components/Viewer3D.jsx'
import Surface from '../components/Surface.jsx'
import { Curve3D, Point3D, LevelCurves3D } from '../components/Overlays3D.jsx'
import { Slider, Toggle, ExamplePicker, CustomBox, FormulaInput, NumBox, useCompiled } from '../components/Controls.jsx'
import { Plot2D, pathD } from '../components/Plot2D.jsx'
import Tex from '../components/Tex.jsx'
import RichText from '../components/RichText.jsx'
import { fmt } from '../lib/formula.js'
import { useView } from '../lib/view.js'

/**
 * Limits of f(x, y) at (0, 0) along paths (Topic 25). Config fields (examples override any):
 *   f (formula; undefined at the origin is fine), at0 (the value defined at (0, 0)), z: [view], box (half-width),
 *   path: 'x' | 'y' | 'line' | 'parabola', m (slope of y = m x), k (y = k x²), caption.
 * The surface is drawn with the path on it; f along the path is plotted against x, and its limit as
 * x → 0 is compared with f(0, 0). Different limits along different paths ⇒ not continuous.
 * "Your own…": f and f(0, 0).
 */
export default function LimitsScene({ problem: cfg, examples, exampleIndex = 0, onExample, onCustom }) {
  const own = !!cfg.isCustom
  const comp = useCompiled(cfg.f, ['x', 'y'])
  const fn = useMemo(() => (comp.ok ? comp.fn : () => NaN), [comp])
  const at0 = cfg.at0 ?? 0
  const L = cfg.box ?? 1
  const xr = useMemo(() => [-L, L], [L])
  const zr = useMemo(() => cfg.z ?? [-1.2, 1.2], [cfg.z])
  const [path, setPath] = useState(cfg.path ?? 'line')
  const [m, setM] = useState(cfg.m ?? 1)
  const [k, setK] = useState(cfg.k ?? 1)
  const [walk, setWalk] = useState(false)
  const [levels, setLevels] = useState(false)

  const P = useMemo(() => {
    if (path === 'x') return (t) => [t, 0]
    if (path === 'y') return (t) => [0, t]
    if (path === 'parabola') return (t) => [t, k * t * t]
    return (t) => [t, m * t]
  }, [path, m, k])
  const coef = (c) => (c === 1 ? '' : c === -1 ? '-' : `${fmt(c, 2)}\\,`)
  const c = path === 'parabola' ? k : m
  const pathTex = path === 'x' || ((path === 'line' || path === 'parabola') && c === 0) ? 'y = 0' : path === 'y' ? 'x = 0' : path === 'parabola' ? `y = ${coef(k)}x^2` : `y = ${coef(m)}x`
  const g = (t) => fn(...P(t))
  const tiny = 1e-5
  const left = g(-tiny)
  const right = g(tiny)
  const same = Math.abs(left - right) < 1e-3 * (1 + Math.abs(right))
  const limit = same ? (left + right) / 2 : NaN
  const matches = same && Math.abs(limit - at0) < 1e-3 * (1 + Math.abs(at0))
  const curve = useMemo(() => {
    const out = []
    for (let i = 0; i <= 400; i++) {
      const t = -L + (2 * L * i) / 400
      if (Math.abs(t) < 1e-9) continue
      const [x, y] = P(t)
      if (Math.abs(y) > L * 1.0001) {
        out.push([x, y, NaN])
        continue
      }
      out.push([x, y, fn(x, y)])
    }
    return out
  }, [P, fn, L])
  const lv = useMemo(() => {
    const n = 12
    return Array.from({ length: n }, (_, i) => zr[0] + ((zr[1] - zr[0]) * (i + 0.5)) / n)
  }, [zr])
  const lvColors = useMemo(() => lv.map((_, i) => `hsl(${(i * 360) / lv.length}, 75%, 45%)`), [lv])
  const lim = (v) => (Number.isFinite(v) && Math.abs(v) < 1e6 ? fmt(v, 3) : '\\infty')

  const overlay = (
    <div className="boxes-readout">
      <div className="result">
        <Tex>{`\\text{Along } ${pathTex}: \\quad ${same ? `${'f'} \\to ${lim(limit)}` : `f \\to ${lim(left)} \\text{ from the left}, \\; ${lim(right)} \\text{ from the right}`}`}</Tex>
      </div>
      <div className="result big-result">
        <Tex>{`f(0, 0) = ${fmt(at0, 3)}`}</Tex>
      </div>
      <div className={matches ? 'check-yes' : 'check-no'}>{matches ? 'This path gives f(0, 0). Try other paths.' : 'This path does not give f(0, 0): f is not continuous at (0, 0).'}</div>
      <div className="help">Continuous at (0, 0) means every path into (0, 0) gives the limit f(0, 0).</div>
    </div>
  )

  return (
    <div className="explorer">
      <div className="stage">
        <Viewer3D bounds={{ x: xr, y: xr, z: zr }} overlay={overlay}>
          <Surface fn={fn} xr={xr} yr={xr} zr={zr} resolution={140} opacity={0.85} />
          <Curve3D points={curve} color="#e4572e" width={6} zr={zr} />
          {/* the path itself, in the xy-plane */}
          <Curve3D points={curve.map(([x, y]) => [x, y, Math.abs(y) > L ? NaN : 0])} color="#e4572e" width={3} dashed />
          <Point3D p={[0, 0, at0]} color="#111" r={0.05} label="f(0, 0)" />
          {levels && <LevelCurves3D fn={fn} xr={xr} yr={xr} zr={zr} levels={lv} colors={lvColors} onSurface={false} onFloor />}
          {walk && <Walker g={g} P={P} L={L} zr={zr} />}
        </Viewer3D>
      </div>
      <aside className="panel">
        {cfg.caption && (
          <p className="caption">
            <RichText>{cfg.caption}</RichText>
          </p>
        )}
        <ExamplePicker examples={examples} exampleIndex={exampleIndex} onExample={onExample} ownLabel="Your own f…" />
        {own && (
          <CustomBox>
            <FormulaInput label="f(x, y) away from (0, 0)" prefix="f = " value={cfg.f} onChange={(v) => onCustom({ f: v })} onCompiled={() => {}} />
            <div className="two-nums">
              <NumBox label="f(0, 0) =" value={at0} onChange={(v) => onCustom({ at0: v })} />
            </div>
          </CustomBox>
        )}
        {!own && comp.ok && (
          <div className="current-f">
            <Tex>{`f(x, y) = ${comp.tex}, \\quad f(0, 0) = ${fmt(at0, 3)}`}</Tex>
          </div>
        )}
        <label className="control">
          <span className="control-row">Path into (0, 0)</span>
          <select value={path} onChange={(e) => setPath(e.target.value)}>
            <option value="x">along the x-axis (y = 0)</option>
            <option value="y">along the y-axis (x = 0)</option>
            <option value="line">along a line y = m x</option>
            <option value="parabola">along a parabola y = k x²</option>
          </select>
        </label>
        {path === 'line' && <Slider label="Slope m" value={m} min={-4} max={4} step={0.1} onChange={setM} format={(v) => fmt(v, 2)} />}
        {path === 'parabola' && <Slider label="k in y = k x²" value={k} min={-4} max={4} step={0.1} onChange={setK} format={(v) => fmt(v, 2)} />}
        <button className={`chip play${walk ? ' on' : ''}`} onClick={() => setWalk((w) => !w)}>
          {walk ? '■ Stop' : '▶ Walk toward (0, 0)'}
        </button>
        <Plot2D xr={[-L, L]} yr={zr} xLabel={path === 'y' ? 'y' : 'x'} yLabel="f" width={280} title="f along the path">
          {(s) => (
            <>
              <path d={pathD(curve.map(([x, y, z]) => [path === "y" ? y : x, z]), s)} fill="none" stroke="#e4572e" strokeWidth={2.5} />
              {Number.isFinite(at0) && <circle cx={s.x(0)} cy={s.y(at0)} r={5} fill="#111" />}
            </>
          )}
        </Plot2D>
        <details className="more">
          <summary>More</summary>
          <Toggle label="Level curves on the floor" checked={levels} onChange={setLevels} />
        </details>
      </aside>
    </div>
  )
}

/** A dot sliding along the path toward (0, 0) from both sides, again and again. */
function Walker({ g, P, L, zr }) {
  const { P: toScene } = useView()
  const a = useRef()
  const b = useRef()
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current = (t.current + Math.min(dt, 0.05) / 4) % 1
    const s = L * (1 - t.current) ** 2 + 1e-4
    for (const [ref, sign] of [[a, 1], [b, -1]]) {
      const [x, y] = P(sign * s)
      const z = g(sign * s)
      if (ref.current) {
        const ok = Number.isFinite(z) && z >= zr[0] && z <= zr[1] && Math.abs(y) <= L
        ref.current.visible = ok
        if (ok) ref.current.position.set(...toScene(x, y, z))
      }
    }
  })
  const r = L * 0.035
  return (
    <>
      <mesh ref={a}>
        <sphereGeometry args={[r, 16, 12]} />
        <meshStandardMaterial color="#e4572e" />
      </mesh>
      <mesh ref={b}>
        <sphereGeometry args={[r, 16, 12]} />
        <meshStandardMaterial color="#8e44ad" />
      </mesh>
    </>
  )
}
