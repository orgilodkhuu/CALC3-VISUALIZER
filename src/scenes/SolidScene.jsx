import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import Viewer3D from '../components/Viewer3D.jsx'
import { Curve3D, Point3D } from '../components/Overlays3D.jsx'
import { Label3D } from '../components/Axes.jsx'
import { Slider, Toggle, ExamplePicker, CustomBox, FormulaInput } from '../components/Controls.jsx'
import TripleBoundsInputs from '../components/TripleBoundsInputs.jsx'
import Tex from '../components/Tex.jsx'
import RichText from '../components/RichText.jsx'
import { fmt } from '../lib/formula.js'
import { viridis } from '../lib/colormap.js'
import { useView } from '../lib/view.js'
import {
  compileTriple,
  compileIntegrand3,
  iterated3,
  volume3,
  pieceSum,
  solidFaces,
  sliceFace,
  innerStick,
  xyzBox,
  toXYZ,
  tripleTex,
  VAR_TEXT,
} from '../lib/triple.js'

/**
 * Solid regions and their small pieces (Topics 22, 24). Config fields (examples override any):
 *   mode: 'region'  R drawn from triple-integral bounds (see lib/triple.js); a slice at one value of the
 *                   outer variable, and the inner "stick" from the inner lower limit to the upper one.
 *                   With `pieceToggle`, a "Small pieces" toggle cuts R into pieces like 'pieces'.
 *         'pieces'  R cut into n × n × n pieces (boxes, or curved pieces in cyl/sph), colored by f;
 *                   Σ f ΔV next to ∭ f dV
 *         'coords'  a point in cylindrical (r, θ, z) or spherical (ρ, θ, φ) coordinates, set with sliders
 *         'piece'   one small piece ΔV (rectangular, cylindrical or spherical), measured: exact volume vs
 *                   Δr Δθ Δz and r Δr Δθ Δz (or the spherical versions)
 *   bounds, f, pieces, systems (coordinate systems offered under "Your own"), caption;
 *   coords/piece: system ('rect' | 'cyl' | 'sph'), point (native coordinates), corner + size (piece).
 */
export default function SolidScene(props) {
  const mode = props.problem.mode ?? 'region'
  if (mode === 'coords') return <CoordsMode {...props} />
  if (mode === 'piece') return <PieceMode {...props} />
  return <BoundsMode {...props} mode={mode} />
}

const COL = { region: '#4e79a7', edge: '#1f4e8c', slice: '#f28e2b', stick: '#8e44ad', point: '#e4572e', r: '#e4572e', z: '#1f5fd6', angle: '#2a9d4b', piece: '#f2b134' }
const PI = Math.PI

function Panel({ cfg, examples, exampleIndex, onExample, ownLabel, custom, children }) {
  return (
    <aside className="panel">
      {cfg.caption && (
        <p className="caption">
          <RichText>{cfg.caption}</RichText>
        </p>
      )}
      <ExamplePicker examples={examples} exampleIndex={exampleIndex} onExample={onExample} ownLabel={ownLabel} />
      {cfg.isCustom && custom && <CustomBox>{custom}</CustomBox>}
      {children}
    </aside>
  )
}

/** A friendly multiple of π for angles (π/3, 5π/4), else the number. */
function angleText(t) {
  const m = (t / PI) * 12
  if (Math.abs(m - Math.round(m)) < 1e-6) {
    const g = (a, b) => (b ? g(b, a % b) : a)
    let p = Math.round(m)
    if (p === 0) return '0'
    let q = 12
    const d = g(Math.abs(p), q)
    p /= d
    q /= d
    const top = `${p === 1 ? '' : p === -1 ? '−' : p}π`
    return q === 1 ? top : `${top}/${q}`
  }
  return fmt(t, 2)
}

/** Plain-text bound for labels on the picture: 2pi → 2π, theta → θ, sqrt( → √(. */
const pretty = (s) =>
  String(s)
    .replace(/theta/g, 'θ')
    .replace(/rho/g, 'ρ')
    .replace(/phi/g, 'φ')
    .replace(/sqrt\(/g, '√(')
    .replace(/pi/g, 'π')
    .replace(/\^2/g, '²')
    .replace(/\*/g, '·')
    .replace(/\s*-\s*/g, ' − ')
    .replace(/^ − /, '−')

/* ------------------------------------------------------------------ geometry helpers */

/** One translucent mesh for many (N+1)² grid patches, plus their outlines. */
function Patches({ faces, color = COL.region, opacity = 0.22, edgeColor = COL.edge, edgeOpacity = 0.9, edges = true }) {
  const { zScale } = useView()
  const { mesh, lines } = useMemo(() => {
    const pos = []
    const idx = []
    const ln = []
    let base = 0
    for (const f of faces) {
      const N = f.N
      const at = (i, j) => (j * (N + 1) + i) * 3
      for (let k = 0; k < f.pts.length; k += 3) pos.push(f.pts[k], f.pts[k + 1], f.pts[k + 2] * zScale)
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const k = base + j * (N + 1) + i
          idx.push(k, k + 1, k + N + 2, k, k + N + 2, k + N + 1)
        }
      base += (N + 1) * (N + 1)
      if (edges) {
        const seg = (i0, j0, i1, j1) => {
          const a = at(i0, j0)
          const b = at(i1, j1)
          ln.push(f.pts[a], f.pts[a + 1], f.pts[a + 2] * zScale, f.pts[b], f.pts[b + 1], f.pts[b + 2] * zScale)
        }
        for (let i = 0; i < N; i++) seg(i, 0, i + 1, 0), seg(i, N, i + 1, N), seg(0, i, 0, i + 1), seg(N, i, N, i + 1)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    const l = new THREE.BufferGeometry()
    l.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3))
    return { mesh: g, lines: l }
  }, [faces, zScale, edges])
  useEffect(
    () => () => {
      mesh.dispose()
      lines.dispose()
    },
    [mesh, lines],
  )
  return (
    <group>
      <mesh geometry={mesh}>
        <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {edges && (
        <lineSegments geometry={lines}>
          <lineBasicMaterial color={edgeColor} transparent opacity={edgeOpacity} />
        </lineSegments>
      )}
    </group>
  )
}

/**
 * Pieces given by a native low corner u0 and sizes d (boxes in rect; curved in cyl/sph), drawn as one
 * mesh with vertex colors (by f, or one color), plus edges. k = subdivisions per curved edge.
 */
function Pieces({ pieces, coords, colorOf, k = coords === 'rect' ? 1 : 3, edges = true, opacity = 1, edgeOpacity = 0.55 }) {
  const { zScale } = useView()
  const { mesh, lines } = useMemo(() => {
    const pos = []
    const col = []
    const idx = []
    const ln = []
    const P = (u) => {
      const p = toXYZ(coords, u)
      return [p[0], p[1], p[2] * zScale]
    }
    for (const pc of pieces) {
      const c = colorOf(pc)
      const at = (s) => P([pc.u0[0] + s[0] * pc.d[0], pc.u0[1] + s[1] * pc.d[1], pc.u0[2] + s[2] * pc.d[2]])
      for (let ax = 0; ax < 3; ax++) {
        const a1 = (ax + 1) % 3
        const a2 = (ax + 2) % 3
        for (const side of [0, 1]) {
          const base = pos.length / 3
          for (let j = 0; j <= k; j++)
            for (let i = 0; i <= k; i++) {
              const s = [0, 0, 0]
              s[ax] = side
              s[a1] = i / k
              s[a2] = j / k
              pos.push(...at(s))
              col.push(...c)
            }
          for (let j = 0; j < k; j++)
            for (let i = 0; i < k; i++) {
              const q = base + j * (k + 1) + i
              idx.push(q, q + 1, q + k + 2, q, q + k + 2, q + k + 1)
            }
        }
        if (edges)
          for (const e1 of [0, 1])
            for (const e2 of [0, 1])
              for (let i = 0; i < k; i++) {
                const s0 = [0, 0, 0]
                const s1 = [0, 0, 0]
                s0[a1] = s1[a1] = e1
                s0[a2] = s1[a2] = e2
                s0[ax] = i / k
                s1[ax] = (i + 1) / k
                ln.push(...at(s0), ...at(s1))
              }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const l = new THREE.BufferGeometry()
    l.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3))
    return { mesh: g, lines: l }
  }, [pieces, coords, colorOf, k, zScale, edges])
  useEffect(
    () => () => {
      mesh.dispose()
      lines.dispose()
    },
    [mesh, lines],
  )
  return (
    <group>
      <mesh geometry={mesh}>
        <meshStandardMaterial
          vertexColors
          roughness={0.7}
          metalness={0.02}
          side={THREE.DoubleSide}
          transparent={opacity < 1}
          opacity={opacity}
          depthWrite={opacity >= 1}
          polygonOffset
          polygonOffsetFactor={2}
          polygonOffsetUnits={2}
        />
      </mesh>
      {edges && (
        <lineSegments geometry={lines}>
          <lineBasicMaterial color="#3a2a10" transparent opacity={edgeOpacity} />
        </lineSegments>
      )}
    </group>
  )
}

/** Plot box around a set of xyz ranges, padded, with room for the axes' origin. */
function boxAround(bb, keepOrigin = true) {
  const r = (a) => {
    let lo = keepOrigin ? Math.min(a[0], 0) : a[0]
    let hi = keepOrigin ? Math.max(a[1], 0) : a[1]
    if (!(hi - lo > 1e-9)) (lo -= 1), (hi += 1)
    return [lo, hi]
  }
  const x = r(bb.x)
  const y = r(bb.y)
  const z = r(bb.z)
  const pad = 0.08 * Math.max(x[1] - x[0], y[1] - y[0])
  return { x: [x[0] - pad, x[1] + pad], y: [y[0] - pad, y[1] + pad], z: [z[0] - pad * 0.5, z[1] + pad * 0.5] }
}

/* ------------------------------------------------------------------ bounds: region / pieces */

function useLastGood(value, key) {
  const last = useRef(null)
  if (value?.ok) last.current = { value, key }
  return last.current
}

function BoundsMode({ problem: cfg, examples, exampleIndex = 0, onExample, onCustom, mode }) {
  const own = !!cfg.isCustom
  const coordsNow = cfg.bounds?.coords ?? 'rect'
  const tbNow = useMemo(() => compileTriple(cfg.bounds), [JSON.stringify(cfg.bounds)]) // eslint-disable-line react-hooks/exhaustive-deps
  const fNow = useMemo(() => compileIntegrand3(cfg.f ?? '1', coordsNow), [cfg.f, coordsNow])
  const goodT = useLastGood(tbNow, cfg.bounds)
  const goodF = useLastGood(fNow)
  const tb = goodT?.value
  const B = goodT?.key
  const F = goodF?.value

  const isPieces = mode === 'pieces'
  const [showPieces, setShowPieces] = useState(isPieces)
  const [showSlice, setShowSlice] = useState(!isPieces)
  const [showSolid, setShowSolid] = useState(true)
  const curved = tb && tb.coords !== 'rect'
  const maxN = curved ? 12 : 16
  const [n, setN] = useState(cfg.pieces ?? 6)
  const nn = Math.min(n, maxN)
  const [oT, setOT] = useState(0.5) // slice position along the outer range (0..1)
  const [mT, setMT] = useState(0.5) // stick position along the middle range at that slice

  const faces = useMemo(() => (tb ? solidFaces(tb) : []), [tb])
  const exact = useMemo(() => (tb && F ? iterated3(tb, F) : NaN), [tb, F])
  const vol = useMemo(() => (tb ? volume3(tb) : NaN), [tb])
  const S = useMemo(() => (tb && F && showPieces ? pieceSum(tb, F, nn) : null), [tb, F, nn, showPieces])

  const bb = useMemo(() => (faces.length ? xyzBox(tb, faces) : { x: [0, 1], y: [0, 1], z: [0, 1] }), [faces, tb])
  const bounds = useMemo(() => boxAround(bb), [bb])
  // Volumes look wrong when squashed: keep true scale unless R is very tall.
  const xySpan = Math.max(bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0])
  const zSpan = bounds.z[1] - bounds.z[0]
  const zScale = zSpan > 2.5 * xySpan ? (2.5 * xySpan) / zSpan : 1
  const diag = Math.hypot(bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0], (bounds.z[1] - bounds.z[0]) * zScale)

  // Colors by f (viridis), one color when f is constant.
  const range = useMemo(() => {
    if (!S || !S.pieces.length) return [0, 1]
    let lo = Infinity
    let hi = -Infinity
    for (const p of S.pieces) (lo = Math.min(lo, p.v)), (hi = Math.max(hi, p.v))
    return [lo, hi]
  }, [S])
  const flat = range[1] - range[0] < 1e-9
  const colorOf = useMemo(() => {
    const one = new THREE.Color(COL.piece)
    const neg = new THREE.Color('#c0504d')
    return (p) => (p.w < 0 ? [neg.r, neg.g, neg.b] : flat ? [one.r, one.g, one.b] : viridis((p.v - range[0]) / (range[1] - range[0])))
  }, [range, flat])

  // Slice and stick.
  const vo = tb?.order[2]
  const vm = tb?.order[1]
  const vi = tb?.order[0]
  const o = tb ? tb.a + (tb.b - tb.a) * oT : 0
  const mLo = tb ? tb.mLo(o) : 0
  const mHi = tb ? tb.mHi(o) : 1
  const m = mLo + (mHi - mLo) * mT
  const slice = useMemo(() => (tb && showSlice && !showPieces ? [sliceFace(tb, o)] : []), [tb, o, showSlice, showPieces])
  const stick = tb && showSlice && !showPieces ? innerStick(tb, o, m) : null
  const P3 = (p) => [p[0], p[1], p[2]]

  const fTex = F?.tex ?? ''
  const ownLabel = 'Your own f and region…'
  const val = (v, name) => (name === 'theta' || name === 'phi' ? angleText(v) : fmt(v, 2))

  const overlay = (
    <div className="boxes-readout">
      {S ? (
        <>
          <div className="result big-result">
            <Tex>{`\\sum f\\,\\Delta V = ${fmt(S.sum)}`}</Tex>
          </div>
          <div className="help">
            {S.pieces.length} pieces
            {tb.coords === 'rect'
              ? `, each ${fmt(S.d[0], 3)} × ${fmt(S.d[1], 3)} × ${fmt(S.d[2], 3)}`
              : `: Δ${VAR_TEXT[tb.sys.vars[0]]} = ${fmt(S.d[0], 3)}, Δθ = ${fmt(S.d[1], 3)}, Δ${VAR_TEXT[tb.sys.vars[2]]} = ${fmt(S.d[2], 3)}`}
          </div>
          <div className="result" style={{ color: '#1f4e8c' }}>
            <Tex>{`\\iiint_R f\\, dV = ${fmt(exact)}`}</Tex>
          </div>
          {S.negative && <div className="help">Red pieces: a lower limit is above the upper limit there, so they count negative.</div>}
        </>
      ) : (
        stick && (
          <>
            <div className="result">
              {VAR_TEXT[vo]} = {val(o, vo)}: {VAR_TEXT[vm]} from {val(mLo, vm)} to {val(mHi, vm)}
            </div>
            <div className="result" style={{ color: COL.stick }}>
              at {VAR_TEXT[vm]} = {val(m, vm)}: {VAR_TEXT[vi]} from {val(stick.lo, vi)} to {val(stick.hi, vi)}
            </div>
          </>
        )
      )}
    </div>
  )

  const custom = (
    <>
      <FormulaInput label="f" prefix="f = " vars={['x', 'y', 'z', 'r', 'theta', 'rho', 'phi']} value={cfg.f ?? '1'} onChange={(v) => onCustom({ f: v })} onCompiled={() => {}} help={false} />
      <TripleBoundsInputs bounds={cfg.bounds} systems={cfg.systems ?? ['rect']} onChange={(b) => onCustom({ bounds: b })} />
      {!tbNow.ok && <div className="error-msg">{tbNow.error}</div>}
      <div className="help">
        Type <code>theta</code>, <code>rho</code>, <code>phi</code>, <code>pi</code>; <code>^</code> for powers, <code>*</code> to multiply.
      </div>
    </>
  )

  const lo = stick?.pts[0]
  const hi = stick?.pts[stick.pts.length - 1]
  const lab = diag / 34

  return (
    <div className="explorer">
      <div className="stage">
        <Viewer3D bounds={bounds} zScale={zScale} overlay={overlay} view={cfg.view}>
          {showSolid && faces.length > 0 && <Patches faces={faces} opacity={S ? 0.1 : 0.2} edgeOpacity={S ? 0.5 : 0.9} />}
          {S && <Pieces pieces={S.pieces} coords={tb.coords} colorOf={colorOf} edges={S.pieces.length <= 3000} />}
          {slice.length > 0 && <Patches faces={slice} color={COL.slice} opacity={0.45} edgeColor="#b35f10" />}
          {stick && (
            <>
              <Curve3D points={stick.pts.map(P3)} color={COL.stick} width={6} />
              <Point3D p={lo} color={COL.stick} r={0.06} />
              <Point3D p={hi} color={COL.stick} r={0.06} />
              {Math.hypot(lo[0] - hi[0], lo[1] - hi[1], (lo[2] - hi[2]) * zScale) < diag / 25 ? (
                // a closed loop (θ from 0 to 2π): one label
                <StickLabel p={lo} text={`${VAR_TEXT[vi]} from ${pretty(B.inner[0])} to ${pretty(B.inner[1])}`} size={lab} />
              ) : (
                <>
                  <StickLabel p={lo} text={`${VAR_TEXT[vi]} = ${pretty(B.inner[0])}`} size={lab} />
                  <StickLabel p={hi} text={`${VAR_TEXT[vi]} = ${pretty(B.inner[1])}`} size={lab} />
                </>
              )}
            </>
          )}
        </Viewer3D>
      </div>

      <Panel {...{ cfg, examples, exampleIndex, onExample }} ownLabel={ownLabel} custom={custom}>
        {tb && F && (
          <div className="current-f bounds-f">
            <Tex>{tripleTex(B, tb, fTex)}</Tex>
          </div>
        )}
        {tb && !showPieces && showSlice && (
          <>
            <Slider label={`Slice: ${VAR_TEXT[vo]}`} value={oT} min={0} max={1} step={0.005} onChange={setOT} format={() => val(o, vo)} />
            <Slider label={`Stick: ${VAR_TEXT[vm]}`} value={mT} min={0} max={1} step={0.005} onChange={setMT} format={() => val(m, vm)} />
          </>
        )}
        {showPieces && <Slider label="Pieces per side" value={nn} min={1} max={maxN} step={1} onChange={setN} />}
        {showPieces && !flat && S && (
          <div className="help colorbar-row">
            <span>Color = f:</span>
            <span>{fmt(range[0], 2)}</span>
            <span className="colorbar" />
            <span>{fmt(range[1], 2)}</span>
          </div>
        )}
        <div className="toggles">
          {!isPieces && <Toggle label="Slice and inner stick" checked={showSlice && !showPieces} onChange={(v) => (setShowSlice(v), v && setShowPieces(false))} />}
          {(isPieces || cfg.pieceToggle) && <Toggle label="Small pieces ΔV" checked={showPieces} onChange={setShowPieces} />}
          <Toggle label="Region R" checked={showSolid} onChange={setShowSolid} />
        </div>
        <details className="more">
          <summary>More</summary>
          {!isPieces && !cfg.pieceToggle && <Toggle label="Small pieces ΔV" checked={showPieces} onChange={setShowPieces} />}
          {Number.isFinite(exact) && (
            <div className="current-f">
              <Tex>{`\\iiint_R f\\, dV = ${fmt(exact)}, \\quad \\text{volume of } R = ${fmt(vol)}`}</Tex>
            </div>
          )}
          <div className="help">
            {tb?.coords === 'cyl'
              ? 'In cylindrical coordinates dV = r dr dθ dz, so the r is added to f.'
              : tb?.coords === 'sph'
                ? 'In spherical coordinates dV = ρ² sin φ dρ dθ dφ, so ρ² sin φ is added to f.'
                : 'Pieces are kept when their center is inside R; f is measured at the center.'}
          </div>
        </details>
      </Panel>
    </div>
  )
}

function StickLabel({ p, text, size }) {
  const { P } = useView()
  const q = P(...p)
  return (
    <Label3D position={[q[0], q[1], q[2] + size * 1.4]} size={size} color={COL.stick} bold>
      {text}
    </Label3D>
  )
}

/* ------------------------------------------------------------------ coordinates */

/** Cylindrical ↔ spherical ↔ rectangular for a point. */
const fromNative = (sys, u) => toXYZ(sys, u)
function toNative(sys, p) {
  const r = Math.hypot(p[0], p[1])
  let t = Math.atan2(p[1], p[0])
  if (t < 0) t += 2 * PI
  if (sys === 'cyl') return [r, t, p[2]]
  return [Math.hypot(r, p[2]), t, Math.atan2(r, p[2])]
}

function arc(center, e1, e2, R, t0, t1, n = 40) {
  const pts = []
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n
    pts.push([0, 1, 2].map((i) => center[i] + R * (Math.cos(t) * e1[i] + Math.sin(t) * e2[i])))
  }
  return pts
}

function CoordsMode({ problem: cfg, examples, exampleIndex = 0, onExample, onCustom }) {
  const own = !!cfg.isCustom
  const [sysL, setSysL] = useState(cfg.system ?? 'cyl')
  const [uL, setUL] = useState(cfg.point ?? [4, PI / 3, 3])
  const sys = own ? cfg.system ?? 'cyl' : sysL
  const u = own ? cfg.point ?? [4, PI / 3, 3] : uL
  const setU = own ? (p) => onCustom({ point: p }) : setUL
  // Switching systems keeps the same point in space.
  const setSys = (s) => {
    const p = fromNative(sys, u)
    // Snap angles that are (nearly) multiples of π/48 so they show as π/3, 5π/4, …
    const snap = (v, i) => {
      if (i === 0 || (s === 'cyl' && i === 2)) return Number(v.toFixed(3))
      const m = Math.round((v / PI) * 48)
      return Math.abs(v - (m * PI) / 48) < 1e-3 ? (m * PI) / 48 : Number(v.toFixed(3))
    }
    const q = toNative(s, p).map(snap)
    if (own) onCustom({ system: s, point: q })
    else (setSysL(s), setUL(q))
  }
  const [surf, setSurf] = useState(true)
  const [more, setMore] = useState({ theta: false, other: false })

  const L = 6
  const bounds = useMemo(() => ({ x: [-L, L], y: [-L, L], z: [-L, L] }), [])
  const p = fromNative(sys, u)
  const [a, t, c] = u // cyl: r, θ, z · sph: ρ, θ, φ
  const rr = sys === 'cyl' ? a : a * Math.sin(c) // distance from the z-axis
  const foot = [rr * Math.cos(t), rr * Math.sin(t), 0]
  const ex = [1, 0, 0]
  const ey = [0, 1, 0]
  const ez = [0, 0, 1]
  const er = [Math.cos(t), Math.sin(t), 0]
  const thArc = arc([0, 0, 0], ex, ey, Math.max(0.9, Math.min(rr, L) * 0.45), 0, t)
  const lab = 0.42
  const mid = (q, w) => q.map((v, i) => (v + w[i]) / 2)
  const show = (v) => fmt(v, 2)
  const s = (k, v) => (k === 'theta' || k === 'phi' ? angleText(v) : show(v))

  const coordSliders =
    sys === 'cyl'
      ? [
          ['r', 'r (distance from the z-axis)', 0, 5.5, 0.05],
          ['theta', 'θ (angle from the x-axis)', 0, 2 * PI, PI / 48],
          ['z', 'z (height)', -5, 5, 0.05],
        ]
      : [
          ['rho', 'ρ (distance from the origin)', 0, 5.5, 0.05],
          ['theta', 'θ (angle from the x-axis)', 0, 2 * PI, PI / 48],
          ['phi', 'φ (angle down from the z-axis)', 0, PI, PI / 48],
        ]

  const overlay = (
    <div className="boxes-readout">
      <div className="result big-result" style={{ color: COL.point }}>
        {sys === 'cyl' ? '(r, θ, z)' : '(ρ, θ, φ)'} = ({s(coordSliders[0][0], a)}, {angleText(t)}, {s(coordSliders[2][0], c)})
      </div>
      {sys === 'cyl' ? (
        <>
          <div className="result">
            <Tex>{`x = r\\cos\\theta = ${show(p[0])}`}</Tex>
          </div>
          <div className="result">
            <Tex>{`y = r\\sin\\theta = ${show(p[1])}`}</Tex>
          </div>
          <div className="result">
            <Tex>{`z = ${show(p[2])}`}</Tex>
          </div>
        </>
      ) : (
        <>
          <div className="result">
            <Tex>{`r = \\rho \\sin\\phi = ${show(rr)}`}</Tex>
          </div>
          <div className="result">
            <Tex>{`x = \\rho\\sin\\phi\\cos\\theta = ${show(p[0])}`}</Tex>
          </div>
          <div className="result">
            <Tex>{`y = \\rho\\sin\\phi\\sin\\theta = ${show(p[1])}`}</Tex>
          </div>
          <div className="result">
            <Tex>{`z = \\rho\\cos\\phi = ${show(p[2])}`}</Tex>
          </div>
        </>
      )}
    </div>
  )

  // Surfaces where one coordinate is constant (as patches).
  const coordSurfaces = useMemo(() => {
    const N = 40
    const grid = (map) => {
      const pts = new Float32Array((N + 1) * (N + 1) * 3)
      let k = 0
      for (let j = 0; j <= N; j++)
        for (let i = 0; i <= N; i++) {
          const q = map(i / N, j / N)
          pts[k++] = q[0]
          pts[k++] = q[1]
          pts[k++] = q[2]
        }
      return { pts, N }
    }
    const out = { main: [], theta: [], other: [] }
    if (sys === 'cyl') {
      if (a > 1e-6) out.main.push(grid((s1, s2) => [a * Math.cos(2 * PI * s1), a * Math.sin(2 * PI * s1), -5 + 10 * s2]))
      out.theta.push(grid((s1, s2) => [5.5 * s1 * Math.cos(t), 5.5 * s1 * Math.sin(t), -5 + 10 * s2]))
      out.other.push(grid((s1, s2) => [5.5 * s2 * Math.cos(2 * PI * s1), 5.5 * s2 * Math.sin(2 * PI * s1), c]))
    } else {
      if (a > 1e-6) out.main.push(grid((s1, s2) => toXYZ('sph', [a, 2 * PI * s1, PI * s2])))
      out.theta.push(grid((s1, s2) => toXYZ('sph', [5.5 * s1, t, PI * s2])))
      out.other.push(grid((s1, s2) => toXYZ('sph', [5.5 * s2, 2 * PI * s1, c])))
    }
    return out
  }, [sys, a, t, c])

  return (
    <div className="explorer">
      <div className="stage">
        <Viewer3D bounds={bounds} overlay={overlay} view={[0.8, 0.5, 0.38]} fit={0.8}>
          {surf && coordSurfaces.main.length > 0 && <Patches faces={coordSurfaces.main} color="#7aa6d8" opacity={0.16} edges={false} />}
          {more.theta && <Patches faces={coordSurfaces.theta} color="#2a9d4b" opacity={0.14} edges={false} />}
          {more.other && <Patches faces={coordSurfaces.other} color="#f28e2b" opacity={0.14} edges={false} />}
          {/* θ on the floor */}
          {t > 0.02 && <Curve3D points={thArc} color={COL.angle} width={4} />}
          {t > 0.02 && <Label3D size={0.62} position={arc([0, 0, 0], ex, ey, Math.max(0.9, Math.min(rr, L) * 0.45) + 0.45, 0, t / 2, 1)[1]}  color={COL.angle} bold>θ</Label3D>}
          {sys === 'cyl' ? (
            <>
              <Curve3D points={[[0, 0, 0], foot]} color={COL.r} width={5} />
              <Label3D size={0.62} position={add3(mid([0, 0, 0], foot), [0, 0, 0.35])}  color={COL.r} bold>r</Label3D>
              <Curve3D points={[foot, p]} color={COL.z} width={5} />
              <Label3D size={0.62} position={add3(mid(foot, p), scale3(er, 0.4))}  color={COL.z} bold>z</Label3D>
            </>
          ) : (
            <>
              <Curve3D points={[[0, 0, 0], p]} color={COL.r} width={5} />
              <Label3D size={0.62} position={add3(mid([0, 0, 0], p), [0, 0, 0.4])}  color={COL.r} bold>ρ</Label3D>
              <Curve3D points={[[0, 0, 0], foot]} color="#666" width={2} dashed />
              <Curve3D points={[foot, p]} color="#666" width={2} dashed />
              {rr > 0.3 && <Label3D size={0.62} position={add3(mid([0, 0, 0], foot), [0, 0, -0.35])}  color="#555">r</Label3D>}
              {c > 0.02 && a > 0.05 && (
                <>
                  <Curve3D points={arc([0, 0, 0], ez, er, Math.max(0.8, a * 0.4), 0, c)} color="#8e44ad" width={4} />
                  <Label3D size={0.62} position={arc([0, 0, 0], ez, er, Math.max(0.8, a * 0.4) + 0.45, 0, c / 2, 1)[1]}  color="#8e44ad" bold>φ</Label3D>
                </>
              )}
            </>
          )}
          <Point3D p={p} color={COL.point} r={0.07} />
        </Viewer3D>
      </div>
      <Panel
        {...{ cfg, examples, exampleIndex, onExample }}
        ownLabel="Your own point…"
        custom={<div className="help">Use the sliders below (or the switch) to set your point; it is kept for this tab.</div>}
      >
        <label className="control">
          <span className="control-row">Coordinates</span>
          <div className="seg">
            {[
              ['cyl', 'Cylindrical (r, θ, z)'],
              ['sph', 'Spherical (ρ, θ, φ)'],
            ].map(([k, label]) => (
              <button key={k} className={sys === k ? 'active' : ''} onClick={() => sys !== k && setSys(k)}>
                {label}
              </button>
            ))}
          </div>
        </label>
        {coordSliders.map(([k, label, mn, mx, st], i) => (
          <Slider key={sys + k} label={label} value={u[i]} min={mn} max={mx} step={st} onChange={(v) => setU(u.map((w, j) => (j === i ? v : w)))} format={(v) => s(k, v)} />
        ))}
        <div className="toggles">
          <Toggle label={sys === 'cyl' ? `Cylinder r = ${show(a)}` : `Sphere ρ = ${show(a)}`} checked={surf} onChange={setSurf} />
        </div>
        <details className="more">
          <summary>More</summary>
          <Toggle label={`Half-plane θ = ${angleText(t)}`} checked={more.theta} onChange={(v) => setMore({ ...more, theta: v })} />
          <Toggle label={sys === 'cyl' ? `Plane z = ${show(c)}` : `Cone φ = ${angleText(c)}`} checked={more.other} onChange={(v) => setMore({ ...more, other: v })} />
          <div className="help">Each coordinate is constant on one surface; the point is where the three surfaces meet.</div>
        </details>
      </Panel>
    </div>
  )
}

const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k]

/* ------------------------------------------------------------------ one piece ΔV */

/** 4 significant digits, so tiny pieces still show their numbers. */
const sig = (v) => (Number.isFinite(v) ? String(Number(v.toPrecision(4))) : '—')

const BASE = {
  rect: [1.5, 1.5, 1.5],
  cyl: [1.5, PI / 5, 1.5],
  sph: [1.5, PI / 5, PI / 8],
}

/** Exact volume of the piece with low corner u0 and sizes d. */
function exactVolume(sys, u0, d) {
  if (sys === 'rect') return d[0] * d[1] * d[2]
  if (sys === 'cyl') return ((Math.pow(u0[0] + d[0], 2) - u0[0] * u0[0]) / 2) * d[1] * d[2]
  return ((Math.pow(u0[0] + d[0], 3) - Math.pow(u0[0], 3)) / 3) * d[1] * (Math.cos(u0[2]) - Math.cos(u0[2] + d[2]))
}

function PieceMode({ problem: cfg, examples, exampleIndex = 0, onExample, onCustom }) {
  const own = !!cfg.isCustom
  const [sysL, setSysL] = useState(cfg.system ?? 'cyl')
  const [cornerL, setCornerL] = useState(cfg.corner ?? [3, PI / 6, 1])
  const [sizeL, setSizeL] = useState(cfg.size ?? 1)
  const sys = own ? cfg.system ?? 'cyl' : sysL
  const corner = own ? cfg.corner ?? [3, PI / 6, 1] : cornerL
  const size = own ? cfg.size ?? 1 : sizeL
  const set = (patch) => {
    if (own) onCustom(patch)
    else {
      if (patch.system) setSysL(patch.system)
      if (patch.corner) setCornerL(patch.corner)
      if (patch.size !== undefined) setSizeL(patch.size)
    }
  }
  const setSys = (s) =>
    set({ system: s, corner: { rect: [1, 1, 1], cyl: [3, PI / 6, 1], sph: [3, PI / 6, PI / 3] }[s] })
  const setC = (i, v) => set({ corner: corner.map((w, j) => (j === i ? v : w)) })

  const d = BASE[sys].map((b) => b * size)
  const exact = exactVolume(sys, corner, d)
  const plain = d[0] * d[1] * d[2]
  const J = sys === 'rect' ? 1 : sys === 'cyl' ? corner[0] : corner[0] * corner[0] * Math.sin(corner[2])
  const formula = J * plain
  const pieces = useMemo(() => [{ u0: corner, d, v: 0, w: 1 }], [corner[0], corner[1], corner[2], d[0], d[1], d[2]]) // eslint-disable-line react-hooks/exhaustive-deps
  const colorOf = useMemo(() => {
    const c = new THREE.Color(COL.piece)
    return () => [c.r, c.g, c.b]
  }, [])

  const L = 6
  const bounds = useMemo(() => ({ x: [-1, L], y: [-1, L], z: [-1, L] }), [])
  const lab = 0.38
  const P = (s) => toXYZ(sys, [corner[0] + s[0] * d[0], corner[1] + s[1] * d[1], corner[2] + s[2] * d[2]])
  // Label the edges on the outside of the piece (the side facing the camera).
  const EDGE = {
    rect: [[0.5, 1, 1], [1, 0.5, 1], [1, 1, 0.5]],
    cyl: [[0.5, 0, 1], [1, 0.5, 1], [1, 0, 0.5]],
    sph: [[0.5, 0, 0], [1, 0.5, 0], [1, 0, 0.5]],
  }
  const edgeMid = (ax) => P(EDGE[sys][ax])
  const out = (q, k = 0.55) => {
    // push a label away from the piece's center
    const c = P([0.5, 0.5, 0.5])
    const v = [q[0] - c[0], q[1] - c[1], q[2] - c[2]]
    const n = Math.hypot(...v) || 1
    return q.map((w, i) => w + (v[i] / n) * k)
  }
  const names =
    sys === 'rect'
      ? ['Δx', 'Δy', 'Δz']
      : sys === 'cyl'
        ? ['Δr', 'r Δθ', 'Δz']
        : ['Δρ', 'ρ sin φ Δθ', 'ρ Δφ']
  const lengths =
    sys === 'rect' ? d : sys === 'cyl' ? [d[0], corner[0] * d[1], d[2]] : [d[0], corner[0] * Math.sin(corner[2]) * d[1], corner[0] * d[2]]

  const guides = []
  if (sys === 'cyl') {
    const z = corner[2]
    guides.push([[0, 0, z], P([0, 0, 0])], [[0, 0, z], P([0, 1, 0])], [[0, 0, 0], [0, 0, z]])
  } else if (sys === 'sph') {
    for (const s of [[0, 0, 0], [0, 1, 0], [0, 0, 1], [0, 1, 1]]) guides.push([[0, 0, 0], P(s)])
  }

  const tx = { rect: ['\\Delta x\\,\\Delta y\\,\\Delta z', ''], cyl: ['\\Delta r\\,\\Delta\\theta\\,\\Delta z', 'r\\,\\Delta r\\,\\Delta\\theta\\,\\Delta z'], sph: ['\\Delta\\rho\\,\\Delta\\theta\\,\\Delta\\phi', '\\rho^2 \\sin\\phi\\,\\Delta\\rho\\,\\Delta\\theta\\,\\Delta\\phi'] }[sys]
  const overlay = (
    <div className="boxes-readout">
      <div className="result big-result">Volume of the piece = {sig(exact)}</div>
      {sys === 'rect' ? (
        <div className="result">
          <Tex>{`${tx[0]} = ${sig(plain)}`}</Tex>
        </div>
      ) : (
        <>
          <div className="result" style={{ color: '#9a3b2b' }}>
            <Tex>{`${tx[0]} = ${sig(plain)}`}</Tex> (not the volume)
          </div>
          <div className="result" style={{ color: '#1f4e8c' }}>
            <Tex>{`${tx[1]} = ${sig(formula)}`}</Tex>
          </div>
          <div className="result">
            volume ÷ <Tex>{tx[1]}</Tex> = {Number.isFinite(exact / formula) ? fmt(exact / formula, 3) : '—'}
          </div>
        </>
      )}
    </div>
  )

  const sliders =
    sys === 'rect'
      ? []
      : sys === 'cyl'
        ? [[0, 'r (distance from the z-axis)', 0, 4.5, 0.05]]
        : [
            [0, 'ρ (distance from the origin)', 0, 4.5, 0.05],
            [2, 'φ (angle down from the z-axis)', 0.05, PI - 0.05 - d[2], PI / 96],
          ]

  return (
    <div className="explorer">
      <div className="stage">
        <Viewer3D bounds={bounds} overlay={overlay} view={[0.85, 0.45, 0.42]}>
          <Pieces pieces={pieces} coords={sys} colorOf={colorOf} k={sys === 'rect' ? 1 : 12} opacity={0.75} edgeOpacity={0.9} />
          {guides.map((g, i) => (
            <Curve3D key={i} points={g} color="#777" width={1.5} dashed />
          ))}
          {[0, 1, 2].map((ax) => (
            <Label3D key={ax} position={out(edgeMid(ax))} size={0.36} color="#5a3a12" bold>
              {names[ax]}
            </Label3D>
          ))}
          <Point3D p={P([0, 0, 0])} color={COL.point} r={0.04} />
        </Viewer3D>
      </div>
      <Panel
        {...{ cfg, examples, exampleIndex, onExample }}
        ownLabel="Your own piece…"
        custom={<div className="help">Use the switch and sliders below to set your piece; it is kept for this tab.</div>}
      >
        <label className="control">
          <span className="control-row">Coordinates</span>
          <div className="seg">
            {[
              ['rect', 'Rectangular'],
              ['cyl', 'Cylindrical'],
              ['sph', 'Spherical'],
            ].map(([k, label]) => (
              <button key={k} className={sys === k ? 'active' : ''} onClick={() => sys !== k && setSys(k)}>
                {label}
              </button>
            ))}
          </div>
        </label>
        <Slider label="Size of the piece" value={size} min={0.02} max={1.5} step={0.01} onChange={(v) => set({ size: v })} format={(v) => `${fmt(v, 2)}×`} />
        {sliders.map(([i, label, mn, mx, st]) => (
          <Slider key={sys + i} label={label} value={Math.min(corner[i], mx)} min={mn} max={mx} step={st} onChange={(v) => setC(i, v)} format={(v) => (i === 2 ? angleText(v) : fmt(v, 2))} />
        ))}
        <div className="current-f" style={{ fontSize: '1.02rem' }}>
          Edges:{' '}
          {names.map((nm, i) => (
            <span key={i}>
              {nm} = {fmt(lengths[i], 3)}
              {i < 2 ? ', ' : ''}
            </span>
          ))}
        </div>
        <details className="more">
          <summary>More</summary>
          {sys === 'rect' && [0, 1, 2].map((i) => <Slider key={i} label={['x', 'y', 'z'][i]} value={corner[i]} min={-1} max={4} step={0.05} onChange={(v) => setC(i, v)} format={(v) => fmt(v, 2)} />)}
          {sys !== 'rect' && <Slider label="θ (where the piece starts)" value={corner[1]} min={0} max={2 * PI} step={PI / 48} onChange={(v) => setC(1, v)} format={angleText} />}
          {sys === 'cyl' && <Slider label="z (where the piece starts)" value={corner[2]} min={-1} max={4} step={0.05} onChange={(v) => setC(2, v)} format={(v) => fmt(v, 2)} />}
          <div className="help">
            The orange dot is the corner ({sys === 'rect' ? 'x, y, z' : sys === 'cyl' ? 'r, θ, z' : 'ρ, θ, φ'}) of the piece; the formula uses that corner. Shrink the piece and the ratio goes to 1.
          </div>
        </details>
      </Panel>
    </div>
  )
}
