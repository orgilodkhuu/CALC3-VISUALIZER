import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import Viewer3D from '../components/Viewer3D.jsx'
import { Slider, Toggle, ExamplePicker, CustomBox } from '../components/Controls.jsx'
import { useField3, FieldArrows3D } from '../components/Field3.jsx'
import { SC, signRGB, ColoredQuads, boxAround } from '../components/Surface3.jsx'
import TripleBoundsInputs from '../components/TripleBoundsInputs.jsx'
import Tex from '../components/Tex.jsx'
import RichText from '../components/RichText.jsx'
import { fmt } from '../lib/formula.js'
import { add, sub, scale, norm, boxFluxes } from '../lib/vec3.js'
import { surfacePieces, fluxIntegral } from '../lib/surface.js'
import { compileTriple, iterated3, pieceSum, solidFaces, solidPatches, xyzBox, nativeBox, insideSign, toXYZ, VAR_TEX, VAR_TEXT } from '../lib/triple.js'

/**
 * The divergence theorem (Topic 23): ∭_R div F dV = ∯_S F · dA, S = the surface of R, outward.
 * Config fields (examples override any):
 *   mode: 'cancel'   R cut into n × n × n small boxes (kept when the center is in R); each face colored by
 *                    its flux out of its box. Pull the boxes apart: a face shared by two boxes is
 *                    "out" for one and "in" for the other, so only the outside faces are left in the sum.
 *         'theorem'  the solid R with its surface colored by F · n (green out, red in); ∭ div F dV next to
 *                    ∯ F · dA; "Show the flow" releases dye all through R
 *   bounds (lib/triple.js, like Topics 22 and 24), F, pieces, caption.
 * "Your own…": the bounds and F, kept in the tab's store.
 */
export default function GaussScene({ problem, examples, exampleIndex = 0, onExample, onCustom }) {
  const cfg = problem
  const mode = cfg.mode ?? 'theorem'
  const own = !!cfg.isCustom
  const field = useField3(cfg.F, own ? onCustom : null)
  const F = field.ok ? field.F : null
  const tbNow = useMemo(() => compileTriple(cfg.bounds), [JSON.stringify(cfg.bounds)]) // eslint-disable-line react-hooks/exhaustive-deps
  const last = useRef(null)
  if (tbNow.ok) last.current = { tb: tbNow, B: cfg.bounds }
  const tb = last.current?.tb
  const B = last.current?.B
  const faces = useMemo(() => (tb ? solidFaces(tb, 24) : []), [tb])
  const bounds = useMemo(() => (faces.length ? boxAround(xyzBox(tb, faces)) : { x: [-1, 1], y: [-1, 1], z: [-1, 1] }), [faces, tb])
  const size = Math.hypot(bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0], bounds.z[1] - bounds.z[0])
  const divInt = useMemo(() => (tb && field.ok ? iterated3(tb, { at: (u) => field.div.fn(...toXYZ(tb.coords, u)) }) : NaN), [tb, field])

  const panelTop = (
    <>
      {cfg.caption && (
        <p className="caption">
          <RichText>{cfg.caption}</RichText>
        </p>
      )}
      <ExamplePicker examples={examples} exampleIndex={exampleIndex} onExample={onExample} ownLabel="Your own region and F…" />
      {own && (
        <CustomBox>
          <TripleBoundsInputs bounds={cfg.bounds} systems={mode === 'cancel' ? ['rect'] : ['rect', 'cyl', 'sph']} onChange={(b) => onCustom({ bounds: b })} />
          {!tbNow.ok && <div className="error-msg">{tbNow.error}</div>}
          {field.inputs}
        </CustomBox>
      )}
      <div className="current-f">
        {field.ok && (
          <div>
            <Tex>{`\\vec F = (${field.parts.join(',\\; ')})`}</Tex>
          </div>
        )}
        {tb && (
          <div>
            <Tex>{regionTex(tb)}</Tex>
          </div>
        )}
      </div>
    </>
  )
  const props = { cfg, F, field, tb, B, bounds, size, divInt, panelTop }
  if (mode === 'cancel') return <CancelMode {...props} />
  return <TheoremMode {...props} />
}

const sig = (v) => (Number.isFinite(v) && Math.abs(v) < 1 && Math.abs(v) > 1e-9 ? String(Number(v.toPrecision(3))) : fmt(v, Math.abs(v) >= 1000 ? 1 : 3))

/** A number as TeX: multiples of π/12 as fractions of π. */
function numTex(v) {
  const m = (v / Math.PI) * 12
  if (Math.abs(v) > 1e-9 && Math.abs(m - Math.round(m)) < 1e-6 && Math.abs(v - Math.round(v)) > 1e-6) {
    const g = (a, b) => (b ? g(b, a % b) : a)
    let p = Math.round(m)
    let q = 12
    const d = g(Math.abs(p), q)
    p /= d
    q /= d
    const top = `${p < 0 ? '-' : ''}${Math.abs(p) === 1 ? '' : Math.abs(p)}\\pi`
    return q === 1 ? top : `\\tfrac{${top}}{${q}}`
  }
  return fmt(v, 3)
}

/** R as inequalities, outer variable first: 0 ≤ x ≤ 4, 0 ≤ y ≤ 5, x/2 ≤ z ≤ 2. */
function regionTex(tb) {
  const [vi, vm, vo] = tb.order.map((v) => VAR_TEX[v])
  return `R:\\; ${numTex(tb.a)} \\le ${vo} \\le ${numTex(tb.b)},\\;\\; ${tb.tex.mLo} \\le ${vm} \\le ${tb.tex.mHi},\\;\\; ${tb.tex.iLo} \\le ${vi} \\le ${tb.tex.iHi}`
}

/** Plain-text limit for face names: 2pi → 2π, sqrt( → √(. */
const pretty = (s) =>
  String(s)
    .replace(/theta/g, 'θ')
    .replace(/rho/g, 'ρ')
    .replace(/phi/g, 'φ')
    .replace(/sqrt\(/g, '√(')
    .replace(/pi/g, 'π')
    .replace(/\^2/g, '²')
    .replace(/\*/g, '·')

function faceName(f, tb, B) {
  const [vi, vm, vo] = tb.order
  const [v, lims] = f.name.startsWith('outer') ? [vo, B.outer] : f.name.startsWith('middle') ? [vm, B.middle] : [vi, B.inner]
  return `${VAR_TEXT[v]} = ${pretty(lims[f.name.endsWith('lo') ? 0 : 1])}`
}

function Shell({ bounds, overlay, stage, panel }) {
  return (
    <div className="explorer">
      <div className="stage">
        <Viewer3D bounds={bounds} overlay={overlay}>
          {stage}
        </Viewer3D>
      </div>
      <aside className="panel">{panel}</aside>
    </div>
  )
}

/* ------------------------------------------------------------------ theorem: both sides */

function TheoremMode({ F, field, tb, B, bounds, size, divInt, panelTop }) {
  const [arrows, setArrows] = useState(true)
  const [flow, setFlow] = useState(false)
  const patches = useMemo(() => (tb ? solidPatches(tb) : []), [tb])
  const flux = useMemo(() => (F && patches.length ? fluxIntegral(F, patches, 16) : { total: NaN, each: [] }), [F, patches])
  const cells = useMemo(() => surfacePieces(patches, 18), [patches])
  const dens = useMemo(
    () =>
      F
        ? cells.map((pc) => {
            const c = pc.corners.reduce((a, p) => add(a, scale(p, 0.25)), [0, 0, 0])
            const L = norm(pc.dA)
            const v = F(...c)
            return L > 0 ? (v[0] * pc.dA[0] + v[1] * pc.dA[1] + v[2] * pc.dA[2]) / L : 0
          })
        : [],
    [F, cells],
  )
  const max = Math.max(...dens.map((v) => (Number.isFinite(v) ? Math.abs(v) : 0)), 1e-12)
  const colors = useMemo(() => dens.map((v) => signRGB(v, max)), [dens, max])
  const quads = useMemo(() => cells.map((pc) => pc.corners), [cells])
  // F arrows at the centers of a coarser grid on each face.
  const items = useMemo(() => {
    if (!F) return []
    return surfacePieces(patches, 4)
      .map((pc) => pc.corners.reduce((a, p) => add(a, scale(p, 0.25)), [0, 0, 0]))
      .map((p) => [p, F(...p)])
      .filter(([, v]) => v.every(Number.isFinite))
  }, [F, patches])
  const maxF = Math.max(...items.map(([, v]) => norm(v)), 1e-12)
  const close = Math.abs(divInt - flux.total) < 1e-3 * (1 + Math.abs(divInt))

  const overlay = (
    <div className="boxes-readout">
      <div className="result big-result" style={{ color: '#e4572e' }}>
        <Tex>{`\\iiint_R \\text{div}\\,\\vec F\\, dV = ${sig(divInt)}`}</Tex>
      </div>
      <div className="result big-result" style={{ color: SC.path }}>
        <Tex>{`\\oiint_S \\vec F\\cdot d\\vec A = ${sig(flux.total)}`}</Tex>
      </div>
      <div className={close ? 'check-yes' : 'check-no'}>{close ? 'The same number.' : 'Not equal: check that div F is defined everywhere in R.'}</div>
      <div className="help">Surface S colored by F · n: green where F flows out of R, red where it flows in.</div>
    </div>
  )

  return (
    <Shell
      bounds={bounds}
      overlay={overlay}
      stage={
        <>
          <ColoredQuads quads={quads} colors={colors} opacity={flow ? 0.35 : 0.7} edges={false} />
          <FaceOutlines tb={tb} />
          {arrows && <FieldArrows3D items={items} k={(0.12 * size) / maxF} color={SC.F} opacity={0.95} headMax={size * 0.022} />}
          {flow && F && tb && <DyeInRegion F={F} tb={tb} size={size} />}
        </>
      }
      panel={
        <>
          {panelTop}
          <button className={`chip play${flow ? ' on' : ''}`} onClick={() => setFlow((f) => !f)}>
            {flow ? '■ Stop the flow' : '▶ Show the flow'}
          </button>
          {flow && <div className="help flow-help">Dye fills R and F carries it. Where div F &gt; 0 it spreads out and leaves through S; the total that leaves is ∯ F · dA.</div>}
          <div className="toggles">
            <Toggle label="F arrows on S" checked={arrows} onChange={setArrows} />
          </div>
          <details className="more">
            <summary>More</summary>
            {field.ok && (
              <div className="current-f">
                <Tex>{`\\text{div}\\,\\vec F = ${field.div.tex}`}</Tex>
              </div>
            )}
            <table className="piece-table">
              <thead>
                <tr>
                  <th>face of R</th>
                  <th>flux out</th>
                </tr>
              </thead>
              <tbody>
                {patches.map((p, m) => (
                  <tr key={m}>
                    <td>{faceName(p, tb, B)}</td>
                    <td>{sig(flux.each[m])}</td>
                  </tr>
                ))}
                <tr>
                  <td>total</td>
                  <td>{sig(flux.total)}</td>
                </tr>
              </tbody>
            </table>
          </details>
        </>
      }
    />
  )
}

/** Outlines of the faces of R (borders of each face). */
function FaceOutlines({ tb }) {
  const geo = useMemo(() => {
    const ln = []
    if (tb)
      for (const f of solidFaces(tb, 40)) {
        const N = f.N
        const at = (i, j) => (j * (N + 1) + i) * 3
        const seg = (i0, j0, i1, j1) => {
          const a = at(i0, j0)
          const b = at(i1, j1)
          ln.push(f.pts[a], f.pts[a + 1], f.pts[a + 2], f.pts[b], f.pts[b + 1], f.pts[b + 2])
        }
        for (let i = 0; i < N; i++) seg(i, 0, i + 1, 0), seg(i, N, i + 1, N), seg(0, i, 0, i + 1), seg(N, i, N, i + 1)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3))
    return g
  }, [tb])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color={SC.edge} transparent opacity={0.8} />
    </lineSegments>
  )
}

/** Random points inside R (uniform in its native coordinates). */
function sampleInRegion(tb, count) {
  const { lo, hi } = nativeBox(tb)
  const out = []
  for (let tries = 0; out.length < count && tries < count * 40; tries++) {
    const u = lo.map((l, k) => l + Math.random() * (hi[k] - l))
    if (insideSign(tb, u)) out.push(toXYZ(tb.coords, u))
  }
  return out
}

/** Dye filling R, carried by F for `cycle` seconds, again and again. */
function DyeInRegion({ F, tb, size, n = 700, cycle = 3.5 }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
    return g
  }, [n])
  useEffect(() => () => geo.dispose(), [geo])
  const t = useRef(cycle)
  const mat = useRef()
  const k = useMemo(() => {
    let m = 0
    for (const p of sampleInRegion(tb, 200)) {
      const v = F(...p)
      if (v.every(Number.isFinite)) m = Math.max(m, norm(v))
    }
    return m > 0 ? (0.3 * size) / (cycle * m) : 0
  }, [F, tb, size, cycle])
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const pos = geo.attributes.position.array
    t.current += dt
    if (t.current >= cycle) {
      t.current = 0
      const pts = sampleInRegion(tb, n)
      for (let i = 0; i < n; i++) pos.set(pts[i] ?? [NaN, NaN, NaN], 3 * i)
    } else {
      for (let i = 0; i < n; i++) {
        const p = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]
        if (!p.every(Number.isFinite)) continue
        const v1 = F(...p)
        const mid = p.map((c, a) => c + 0.5 * k * dt * v1[a])
        const v2 = F(...mid)
        if (!v2.every(Number.isFinite)) continue
        pos.set(p.map((c, a) => c + k * dt * v2[a]), 3 * i)
      }
    }
    geo.attributes.position.needsUpdate = true
    if (mat.current) mat.current.opacity = 1 - 0.6 * (t.current / cycle)
  })
  return (
    <points geometry={geo}>
      <pointsMaterial ref={mat} color="#e4572e" size={size * 0.012} sizeAttenuation transparent depthWrite={false} />
    </points>
  )
}

/* ------------------------------------------------------------------ cancel: small boxes add up */

function CancelMode({ cfg, F, field, tb, bounds, size, divInt, panelTop }) {
  const [n, setN] = useState(cfg.pieces ?? 3)
  const [spread, setSpread] = useState(cfg.spread ?? 0.4)
  const [insideShown, setInsideShown] = useState(true)
  const rect = tb && tb.coords === 'rect'
  const boxes = useMemo(() => (rect ? pieceSum(tb, { at: () => 1 }, n) : null), [tb, n, rect])
  const surf = useMemo(() => {
    if (!tb || !F) return NaN
    return fluxIntegral(F, solidPatches(tb), 16).total
  }, [tb, F])
  const data = useMemo(() => {
    if (!boxes || !F) return null
    const { lo, d } = boxes
    const key = (u0) => u0.map((v, k) => Math.round((v - lo[k]) / d[k])).join(',')
    const have = new Set(boxes.pieces.map((pc) => key(pc.u0)))
    let total = 0
    let insideSum = 0
    let outsideSum = 0
    const list = boxes.pieces.map((pc) => {
      const idx = pc.u0.map((v, k) => Math.round((v - lo[k]) / d[k]))
      const faces = boxFluxes(F, pc.u0, pc.d, 2).map((f) => {
        const nb = [...idx]
        nb[f.axis] += f.side ? 1 : -1
        const inside = have.has(nb.join(','))
        total += f.flux
        if (inside) insideSum += f.flux
        else outsideSum += f.flux
        return { ...f, inside }
      })
      const center = pc.u0.map((v, k) => v + d[k] / 2)
      return { u0: pc.u0, d: pc.d, center, faces }
    })
    return { list, total, insideSum, outsideSum, count: list.length }
  }, [boxes, F])
  const mid = useMemo(() => {
    if (!data || !data.list.length) return [0, 0, 0]
    return scale(data.list.reduce((a, b) => add(a, b.center), [0, 0, 0]), 1 / data.list.length)
  }, [data])
  const { quads, colors } = useMemo(() => {
    const quads = []
    const colors = []
    if (!data) return { quads, colors }
    const max = Math.max(...data.list.flatMap((b) => b.faces.map((f) => Math.abs(f.flux))), 1e-12)
    for (const b of data.list) {
      const off = scale(sub(b.center, mid), spread * 0.9)
      for (const f of b.faces) {
        if (!insideShown && f.inside) continue
        const [u, v] = [0, 1, 2].filter((k) => k !== f.axis)
        const corner = (su, sv) => {
          const p = [...b.u0]
          p[f.axis] += f.side * b.d[f.axis]
          p[u] += su * b.d[u]
          p[v] += sv * b.d[v]
          return add(p, off)
        }
        quads.push([corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)])
        colors.push(signRGB(f.flux, Math.abs(f.flux) < 1e-9 * max ? max : Math.abs(f.flux)))
      }
    }
    return { quads, colors }
  }, [data, mid, spread, insideShown])
  const view = useMemo(() => {
    // Leave room for the boxes when they are pulled apart.
    const g = 1 + spread * 0.9
    const c = [0, 1, 2].map((k) => (bounds[['x', 'y', 'z'][k]][0] + bounds[['x', 'y', 'z'][k]][1]) / 2)
    const r = (k) => {
      const ax = ['x', 'y', 'z'][k]
      const h = ((bounds[ax][1] - bounds[ax][0]) / 2) * g
      return [c[k] - h, c[k] + h]
    }
    return { x: r(0), y: r(1), z: r(2) }
  }, [bounds, spread])

  const overlay = data ? (
    <div className="boxes-readout">
      <div className="result">
        <Tex>{`\\sum_{\\text{${data.count} boxes}} \\oiint_{\\text{box}} \\vec F\\cdot d\\vec A = ${sig(data.total)}`}</Tex>
      </div>
      <div className="result">
        <Tex>{`\\text{inside faces: } ${sig(Math.abs(data.insideSum) < 1e-9 * (1 + Math.abs(data.total)) ? 0 : data.insideSum)}, \\quad \\text{outside faces: } ${sig(Math.abs(data.outsideSum) < 1e-9 * (1 + Math.abs(data.total) + Math.abs(data.insideSum)) ? 0 : data.outsideSum)}`}</Tex>
      </div>
      <div className="result big-result" style={{ color: '#e4572e' }}>
        <Tex>{`\\iiint_R \\text{div}\\,\\vec F\\, dV = ${sig(divInt)}`}</Tex>
      </div>
      <div className="result big-result" style={{ color: SC.path }}>
        <Tex>{`\\oiint_S \\vec F\\cdot d\\vec A = ${sig(surf)}`}</Tex>
      </div>
      <div className="help">A face shared by two boxes is green for one (out) and red for the other (in): those cancel. Only the outside faces are left.</div>
    </div>
  ) : (
    <div className="boxes-readout">
      <div className="help">Small boxes need the region in x, y, z.</div>
    </div>
  )

  return (
    <Shell
      bounds={view}
      overlay={overlay}
      stage={<ColoredQuads quads={quads} colors={colors} opacity={0.75} />}
      panel={
        <>
          {panelTop}
          <Slider label="Boxes per side (n)" value={n} min={1} max={8} step={1} onChange={setN} />
          <Slider label="Pull the boxes apart" value={spread} min={0} max={1} step={0.01} onChange={setSpread} format={(v) => `${Math.round(v * 100)}%`} />
          <details className="more">
            <summary>More</summary>
            <Toggle label="Show inside faces" checked={insideShown} onChange={setInsideShown} />
            <div className="help">Boxes are kept when their center is in R, so for a curved or slanted R the boxes only approximate it: their sum gets closer as n grows.</div>
            {field.ok && (
              <div className="current-f">
                <Tex>{`\\text{div}\\,\\vec F = ${field.div.tex}`}</Tex>
              </div>
            )}
          </details>
        </>
      }
    />
  )
}
