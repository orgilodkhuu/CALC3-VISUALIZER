import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import Viewer3D from '../components/Viewer3D.jsx'
import { Arrow3D, Point3D } from '../components/Overlays3D.jsx'
import { Label3D } from '../components/Axes.jsx'
import { Slider, Toggle, ExamplePicker, CustomBox, FormulaInput, NumBox, useCompiled } from '../components/Controls.jsx'
import Tex from '../components/Tex.jsx'
import RichText from '../components/RichText.jsx'
import { fmt, partial } from '../lib/formula.js'
import { viridis } from '../lib/colormap.js'
import { sampleGrid, valueRange, levelSurface } from '../lib/levels.js'
import { dot, norm, scale, add } from '../lib/vec3.js'

/**
 * Functions f: R³ → R (Topic 11). Config fields (examples override any):
 *   mode: 'level'     level surfaces f(x, y, z) = c with a c slider; optional nested levels (a 3D contour
 *                     plot) and gradient arrows on the surface
 *         'gradient'  a point P (sliders), the level surface through P, ∇f(P) at right angles to it;
 *                     optional direction v with f_v = ∇f · v / ‖v‖ (worksheet: Δoutput/Δinput, Δinput = ‖v‖)
 *   f, box { x, y, z } (view window), c (level), point, v, caption.
 * "Your own…": f and the view window (and the point, via the sliders).
 */
export default function LevelScene({ problem: cfg, examples, exampleIndex = 0, onExample, onCustom }) {
  const own = !!cfg.isCustom
  const mode = cfg.mode ?? 'level'
  const F = useCompiled(cfg.f, ['x', 'y', 'z'])
  const box = cfg.box ?? { x: [-4, 4], y: [-4, 4], z: [-4, 4] }
  const boxKey = JSON.stringify(box)
  const grid = useMemo(() => (F.ok ? sampleGrid(F.fn, box, 40) : null), [F, boxKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const range = useMemo(() => (grid ? valueRange(grid) : [0, 1]), [grid])
  const grad = useMemo(() => {
    if (!F.ok) return null
    const d = ['x', 'y', 'z'].map((v) => partial(F.node, [v], ['x', 'y', 'z']))
    if (d.some((q) => !q)) {
      // math.js can't differentiate it: use small differences instead.
      const h = 1e-4
      const f = F.fn
      return { fn: (x, y, z) => [(f(x + h, y, z) - f(x - h, y, z)) / (2 * h), (f(x, y + h, z) - f(x, y - h, z)) / (2 * h), (f(x, y, z + h) - f(x, y, z - h)) / (2 * h)], tex: ['f_x', 'f_y', 'f_z'] }
    }
    return { fn: (x, y, z) => d.map((q) => q.fn(x, y, z)), tex: d.map((q) => q.tex) }
  }, [F])

  const bounds = useMemo(() => ({ x: box.x, y: box.y, z: box.z }), [boxKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const size = Math.max(box.x[1] - box.x[0], box.y[1] - box.y[0], box.z[1] - box.z[0])

  const custom = (
    <>
      <FormulaInput label="f(x, y, z)" prefix="f = " vars={['x', 'y', 'z']} value={cfg.f} onChange={(v) => onCustom({ f: v })} onCompiled={() => {}} />
      <BoxInputs box={box} onChange={(b) => onCustom({ box: b })} />
    </>
  )
  const common = { cfg, examples, exampleIndex, onExample, custom, F, grid, range, grad, bounds, size, box, own, onCustom }
  return mode === 'gradient' ? <GradientMode {...common} /> : <LevelMode {...common} />
}

function Panel({ cfg, examples, exampleIndex, onExample, custom, children }) {
  return (
    <aside className="panel">
      {cfg.caption && (
        <p className="caption">
          <RichText>{cfg.caption}</RichText>
        </p>
      )}
      <ExamplePicker examples={examples} exampleIndex={exampleIndex} onExample={onExample} ownLabel="Your own f…" />
      {cfg.isCustom && <CustomBox>{custom}</CustomBox>}
      {children}
    </aside>
  )
}

/** View window x, y, z from … to … (only accepts from < to). */
function BoxInputs({ box, onChange }) {
  return (
    <div className="control">
      <span className="control-row">View</span>
      {['x', 'y', 'z'].map((k) => (
        <div className="two-nums" key={k}>
          <NumBox label={`${k} from`} value={box[k][0]} onChange={(v) => v < box[k][1] && onChange({ ...box, [k]: [v, box[k][1]] })} width={56} />
          <NumBox label="to" value={box[k][1]} onChange={(v) => v > box[k][0] && onChange({ ...box, [k]: [box[k][0], v] })} width={56} />
        </div>
      ))}
    </div>
  )
}

/** One level surface as a lit mesh (normals from ∇f, so it looks smooth). */
function LevelMesh({ tris: input, color, opacity = 1, gradFn }) {
  const geo = useMemo(() => {
    let tris = input
    const g = new THREE.BufferGeometry()
    if (gradFn && tris.length) {
      // Wind every triangle the same way (its front toward ∇f), so lighting has no speckles.
      tris = tris.slice()
      for (let i = 0; i < tris.length; i += 9) {
        const ax = tris[i + 3] - tris[i], ay = tris[i + 4] - tris[i + 1], az = tris[i + 5] - tris[i + 2]
        const bx = tris[i + 6] - tris[i], by = tris[i + 7] - tris[i + 1], bz = tris[i + 8] - tris[i + 2]
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
        const d = gradFn((tris[i] + tris[i + 3] + tris[i + 6]) / 3, (tris[i + 1] + tris[i + 4] + tris[i + 7]) / 3, (tris[i + 2] + tris[i + 5] + tris[i + 8]) / 3)
        if (nx * d[0] + ny * d[1] + nz * d[2] < 0)
          for (let k = 0; k < 3; k++) {
            const t = tris[i + 3 + k]
            tris[i + 3 + k] = tris[i + 6 + k]
            tris[i + 6 + k] = t
          }
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3))
    if (gradFn && tris.length) {
      const n = new Float32Array(tris.length)
      for (let i = 0; i < tris.length; i += 3) {
        const d = gradFn(tris[i], tris[i + 1], tris[i + 2])
        const L = Math.hypot(d[0], d[1], d[2])
        if (L > 1e-12 && d.every(Number.isFinite)) (n[i] = d[0] / L), (n[i + 1] = d[1] / L), (n[i + 2] = d[2] / L)
      }
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    } else g.computeVertexNormals()
    return g
  }, [input, gradFn])
  useEffect(() => () => geo.dispose(), [geo])
  if (!input.length) return null
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial
        color={color}
        roughness={0.55}
        metalness={0.05}
        side={THREE.DoubleSide}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity >= 1}
      />
    </mesh>
  )
}

const fmtC = (v) => fmt(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2)
const vtex = (a, d = 2) => `\\left(${a.map((c) => fmt(c, d)).join(',\\, ')}\\right)`

/* ------------------------------------------------------------------ level surfaces */

function LevelMode({ cfg, examples, exampleIndex, onExample, custom, F, grid, range, grad, bounds, size }) {
  const [c, setC] = useState(cfg.c ?? (range[0] + range[1]) / 2)
  const [several, setSeveral] = useState(false)
  const [arrows, setArrows] = useState(false)
  const cc = Math.min(Math.max(c, range[0]), range[1])
  const tris = useMemo(() => (grid ? levelSurface(grid, cc) : new Float32Array()), [grid, cc])
  const levels = useMemo(() => {
    if (!grid || !several) return []
    const out = []
    for (let k = 1; k <= 5; k++) {
      const v = range[0] + ((range[1] - range[0]) * k) / 6
      out.push({ v, tris: levelSurface(grid, v), color: `#${new THREE.Color(...viridis(k / 6)).getHexString()}` })
    }
    return out
  }, [grid, several, range])

  // Gradient arrows at a spread of points on the surface.
  const arrowsList = useMemo(() => {
    if (!arrows || !grad || !tris.length) return []
    const nTri = tris.length / 9
    const pts = []
    const want = 18
    for (let k = 0; k < want; k++) {
      const t = Math.floor(((k + 0.5) / want) * nTri) * 9
      pts.push([tris[t], tris[t + 1], tris[t + 2]])
    }
    const g = pts.map((p) => grad.fn(...p))
    const big = Math.max(...g.map((v) => (v.every(Number.isFinite) ? norm(v) : 0)), 1e-9)
    const k = (size * 0.14) / big
    return pts.map((p, i) => ({ from: p, to: add(p, scale(g[i], k)) })).filter((a) => a.to.every(Number.isFinite))
  }, [arrows, grad, tris, size])

  const step = Number(((range[1] - range[0]) / 200).toPrecision(2))
  const overlay = (
    <div className="boxes-readout">
      <div className="result big-result">
        <Tex>{`f(x, y, z) = ${fmtC(cc)}`}</Tex>
      </div>
      {!tris.length && <div className="help">No inputs in the view give this output.</div>}
      {several && <div className="help">Also: {levels.map((l) => fmtC(l.v)).join(', ')}</div>}
    </div>
  )

  return (
    <div className="explorer">
      <div className="stage">
        <Viewer3D bounds={bounds} overlay={overlay}>
          <LevelMesh tris={tris} color="#e4572e" opacity={several ? 0.85 : 1} gradFn={grad?.fn} />
          {levels.map((l, i) => (
            <LevelMesh key={i} tris={l.tris} color={l.color} opacity={0.28} gradFn={grad?.fn} />
          ))}
          {arrowsList.map((a, i) => (
            <Arrow3D key={i} from={a.from} to={a.to} color="#1f4e8c" width={3} />
          ))}
        </Viewer3D>
      </div>
      <Panel {...{ cfg, examples, exampleIndex, onExample, custom }}>
        {F.ok && (
          <div className="current-f">
            <Tex>{`f(x, y, z) = ${F.tex}`}</Tex>
          </div>
        )}
        <Slider label="Output c" value={cc} min={range[0]} max={range[1]} step={step || 0.01} onChange={setC} format={fmtC} />
        <div className="toggles">
          {/* One at a time: both together bury the picture. */}
          <Toggle label="Several levels (contour plot)" checked={several} onChange={(on) => (setSeveral(on), on && setArrows(false))} />
          <Toggle label="Gradient vectors ∇f" checked={arrows} onChange={(on) => (setArrows(on), on && setSeveral(false))} />
        </div>
        <details className="more">
          <summary>More</summary>
          {grad && (
            <div className="current-f" style={{ fontSize: '1.05rem' }}>
              <Tex>{`\\nabla f = \\left(${grad.tex.join(',\\; ')}\\right)`}</Tex>
            </div>
          )}
          <div className="help">The surface is computed on a 40 × 40 × 40 grid in the view window. The arrows are drawn shorter than ∇f, all by the same factor.</div>
        </details>
      </Panel>
    </div>
  )
}

/* ------------------------------------------------------------------ gradient at a point */

function GradientMode({ cfg, examples, exampleIndex, onExample, custom, F, grid, grad, bounds, size, box, own, onCustom }) {
  // In "Your own" the point P and direction v are kept with the other inputs (they survive switching examples).
  const [PL, setPL] = useState(cfg.point ?? [1, 1, 1])
  const [showDir, setShowDir] = useState(!!cfg.showDir)
  const [vL, setVL] = useState(cfg.v ?? [1, 0, 0])
  const P = own ? cfg.point ?? [1, 1, 1] : PL
  const setP = own ? (p) => onCustom({ point: p }) : setPL
  const v = own ? cfg.v ?? [1, 0, 0] : vL
  const setV = own ? (w) => onCustom({ v: w }) : setVL
  const [neg, setNeg] = useState(false)
  const [surf, setSurf] = useState(true)

  const fP = F.ok ? F.fn(...P) : NaN
  const tris = useMemo(() => (grid && Number.isFinite(fP) && surf ? levelSurface(grid, fP) : new Float32Array()), [grid, fP, surf])
  const g = grad ? grad.fn(...P) : [NaN, NaN, NaN]
  const gOk = g.every(Number.isFinite)
  const gl = gOk ? norm(g) : NaN
  // ∇f drawn at a length that fits the view; the number says the true length.
  const k = gl > 1e-9 ? Math.min(1, (size * 0.3) / gl) : 1
  const vl = norm(v)
  const u = vl > 1e-9 ? scale(v, 1 / vl) : [0, 0, 0]
  const fv = gOk && vl > 1e-9 ? dot(g, u) : NaN
  const vShown = vl > 1e-9 ? scale(u, size * 0.22) : null
  const M = Math.max(...['x', 'y', 'z'].map((a, i) => Math.max(Math.abs(cfg.v?.[i] ?? 0), 1)), 6)

  const overlay = (
    <div className="boxes-readout">
      <div className="result">
        <Tex>{`f${vtex(P, 2)} = ${fmtC(fP)}`}</Tex>
      </div>
      <div className="result big-result" style={{ color: '#e4572e' }}>
        <Tex>{`\\nabla f = ${gOk ? vtex(g, 3) : '\\text{undefined}'}`}</Tex>
      </div>
      <div className="result">
        <Tex>{`\\|\\nabla f\\| = ${fmt(gl, 3)}`}</Tex> = fastest rate of increase
      </div>
      {showDir && (
        <div className="result" style={{ color: '#8e44ad' }}>
          <Tex>{`f_{\\vec v} = \\nabla f \\cdot \\tfrac{\\vec v}{\\|\\vec v\\|} = ${fmt(fv, 3)}`}</Tex>
        </div>
      )}
      {k < 1 && <div className="help">∇f drawn at {fmt(k, 2)} × its length</div>}
    </div>
  )

  return (
    <div className="explorer">
      <div className="stage">
        <Viewer3D bounds={bounds} overlay={overlay}>
          {surf && <LevelMesh tris={tris} color="#7aa6d8" opacity={0.55} gradFn={grad?.fn} />}
          {gOk && gl > 1e-9 && <Arrow3D from={P} to={add(P, scale(g, k))} color="#e4572e" width={6} />}
          {gOk && gl > 1e-9 && (
            <Label3D position={add(P, scale(g, k * 1.12))} size={size * 0.04} color="#e4572e" bold>
              grad f
            </Label3D>
          )}
          {neg && gOk && gl > 1e-9 && <Arrow3D from={P} to={add(P, scale(g, -k))} color="#1f4e8c" width={5} />}
          {neg && gOk && gl > 1e-9 && (
            <Label3D position={add(P, scale(g, -k * 1.12))} size={size * 0.04} color="#1f4e8c" bold>
              −grad f
            </Label3D>
          )}
          {showDir && vShown && <Arrow3D from={P} to={add(P, vShown)} color="#8e44ad" width={5} />}
          {showDir && vShown && (
            <Label3D position={add(P, scale(vShown, 1.15))} size={size * 0.04} color="#8e44ad" bold>
              v
            </Label3D>
          )}
          <Point3D p={P} color="#111" r={0.05} />
        </Viewer3D>
      </div>
      <Panel {...{ cfg, examples, exampleIndex, onExample, custom }}>
        {F.ok && (
          <div className="current-f">
            <Tex>{`f(x, y, z) = ${F.tex}`}</Tex>
          </div>
        )}
        <div className="vec-sliders">
          <div className="vec-sliders-title">
            <Tex>{`P = ${vtex(P, 2)}`}</Tex>
          </div>
          {['x', 'y', 'z'].map((a, i) => (
            <Slider key={a} label={a} value={P[i]} min={box[a][0]} max={box[a][1]} step={(box[a][1] - box[a][0]) / 160} onChange={(val) => setP(P.map((w, j) => (j === i ? val : w)))} format={(x) => fmt(x, 2)} />
          ))}
        </div>
        <div className="toggles">
          <Toggle label={`Level surface f = ${fmtC(fP)}`} checked={surf} onChange={setSurf} />
          <Toggle label="Direction v" checked={showDir} onChange={setShowDir} />
        </div>
        {showDir && (
          <div className="vec-sliders">
            <div className="vec-sliders-title" style={{ color: '#8e44ad' }}>
              <Tex>{`\\vec v = ${vtex(v, 2)}`}</Tex>
            </div>
            {['x', 'y', 'z'].map((a, i) => (
              <Slider key={a} label={a} value={v[i]} min={-M} max={M} step={0.5} onChange={(val) => setV(v.map((w, j) => (j === i ? val : w)))} format={(x) => fmt(x, 2)} />
            ))}
          </div>
        )}
        <details className="more">
          <summary>More</summary>
          <Toggle label="Also −∇f (fastest decrease)" checked={neg} onChange={setNeg} />
          {grad && (
            <div className="current-f" style={{ fontSize: '1.05rem', marginTop: 10 }}>
              <Tex>{`\\nabla f = \\left(${grad.tex.join(',\\; ')}\\right)`}</Tex>
            </div>
          )}
          <div className="help">Moving along the level surface, f does not change: those directions are at right angles to ∇f.</div>
        </details>
      </Panel>
    </div>
  )
}
