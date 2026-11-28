import { useMemo, useRef, useState } from 'react'
import Viewer3D from '../components/Viewer3D.jsx'
import { ViewContext } from '../lib/view.js'
import { Arrow3D, Curve3D, Point3D } from '../components/Overlays3D.jsx'
import { Label3D } from '../components/Axes.jsx'
import { Slider, Toggle, ExamplePicker, CustomBox } from '../components/Controls.jsx'
import { useField3, FieldArrows3D } from '../components/Field3.jsx'
import { SC, signRGB, SmoothPatches, GridLines, ColoredQuads, PieceTiles, LoopLines, FlowThrough, LoopWalkers, boxAround } from '../components/Surface3.jsx'
import PatchInputs from '../components/PatchInputs.jsx'
import Tex from '../components/Tex.jsx'
import RichText from '../components/RichText.jsx'
import { fmt } from '../lib/formula.js'
import { add, sub, scale, dot, cross, norm, lineIntegral3 } from '../lib/vec3.js'
import { compileSurface, surfacePieces, pieceFlux, fluxIntegral, surfaceEdges, boundaryIntegral, surfaceBox, partials, normalAt } from '../lib/surface.js'

/**
 * Parametric surfaces r(s, t) and integrals over them (Topics 19, 20). Config fields (examples override any):
 *   mode: 'pieces'  the surface cut into n × n pieces; one piece with u = Δ_s r, v = Δ_t r and ΔA = u × v
 *         'flux'    pieces colored by F(r_ij) · ΔA_ij; Σ F · ΔA next to ∬ F · dA; "Show the flow"
 *         'stokes'  each piece gets its own small loop (≈ curl F · ΔA); inside edges cancel, so
 *                   Σ ∮ small loops → ∮ around the edge C; ∬ curl F · dA next to ∮_C F · dr
 *   surface: [{ name, r: [x, y, z] in s, t, s: [a, b], t: [c, d], flip }] (lib/surface.js), F, pieces, caption.
 * "Your own…": the surface (each patch) and F, kept in the tab's store.
 */
export default function SurfaceScene({ problem, examples, exampleIndex = 0, onExample, onCustom }) {
  const cfg = problem
  const mode = cfg.mode ?? 'flux'
  const own = !!cfg.isCustom
  const usesF = mode !== 'pieces'
  const field = useField3(cfg.F ?? ['0', '0', '1'], own && usesF ? onCustom : null)
  const F = usesF && field.ok ? field.F : null
  const surf = useSurface(cfg.surface)
  const [flipAll, setFlipAll] = useState(false)
  const patches = useMemo(() => (surf.ok ? surf.patches.map((p) => ({ ...p, flip: p.flip !== flipAll })) : []), [surf, flipAll])
  const bounds = useMemo(() => (patches.length ? boxAround(surfaceBox(patches)) : { x: [-1, 1], y: [-1, 1], z: [-1, 1] }), [patches])
  // A very tall surface (worksheet #4 reaches z = 100) is squashed in z to fit; the axes keep true values.
  const xySpan = Math.max(bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0])
  const zSpan = bounds.z[1] - bounds.z[0]
  const zScale = zSpan > 2.5 * xySpan ? (2.5 * xySpan) / zSpan : 1
  const size = Math.hypot(bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0], zSpan * zScale)

  const panelTop = (
    <>
      {cfg.caption && (
        <p className="caption">
          <RichText>{cfg.caption}</RichText>
        </p>
      )}
      <ExamplePicker examples={examples} exampleIndex={exampleIndex} onExample={onExample} ownLabel={usesF ? 'Your own surface and F…' : 'Your own surface…'} />
      {own && (
        <CustomBox>
          <PatchInputs specs={cfg.surface} onChange={(s) => onCustom({ surface: s })} />
          {surf.error && <div className="error-msg">{surf.error}</div>}
          {usesF && field.inputs}
        </CustomBox>
      )}
      {surf.ok && (
        <div className="current-f">
          {surf.patches.map((p, k) => (
            <div key={k}>
              <div>
                <Tex>{`${surf.patches.length > 1 ? `\\text{${p.name}: }` : ''}${p.tex}`}</Tex>
              </div>
              <Tex>{`${limTex(p.s0)} \\le s \\le ${limTex(p.s1)},\\quad ${limTex(p.t0)} \\le t \\le ${limTex(p.t1)}`}</Tex>
            </div>
          ))}
          {usesF && field.ok && (
            <div>
              <Tex>{`\\vec F = (${field.parts.join(',\\; ')})`}</Tex>
            </div>
          )}
        </div>
      )}
    </>
  )
  const flipToggle = <Toggle label="Flip the orientation" checked={flipAll} onChange={setFlipAll} />
  const props = { cfg, F, field, patches, bounds, zScale, size, panelTop, flipToggle }
  if (mode === 'pieces') return <PiecesMode {...props} />
  if (mode === 'stokes') return <StokesMode {...props} />
  return <FluxMode {...props} />
}

/** Compile the surface; keep the last one that worked while someone is typing. */
function useSurface(specs) {
  const key = JSON.stringify(specs)
  const now = useMemo(() => compileSurface(specs), [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const last = useRef(null)
  if (now.ok) last.current = now
  return { ...(last.current ?? now), error: now.ok ? null : now.error }
}

const vtex = (a, d = 2) => `\\left(${a.map((c) => fmt(c, d)).join(',\\, ')}\\right)`
const sig = (v) => (Number.isFinite(v) && Math.abs(v) < 1 && Math.abs(v) > 1e-12 ? String(Number(v.toPrecision(3))) : fmt(v, Math.abs(v) >= 1000 ? 1 : 3))

/** A limit as TeX: multiples of π/12 as fractions of π. */
function limTex(v) {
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

/** F arrows at up to ~8 × 8 piece corners per patch (so many pieces don't bury the picture). */
function coarseArrows(F, pieces, n) {
  if (!F) return []
  const every = Math.max(1, Math.ceil(n / 8))
  const out = []
  for (const pc of pieces) {
    if (pc.i % every || pc.j % every) continue
    const v = F(...pc.r)
    if (v.every(Number.isFinite)) out.push([pc.r, v])
  }
  // Leave out arrows too short to read (they would show as dots).
  const max = Math.max(...out.map(([, v]) => norm(v)), 0)
  return out.filter(([, v]) => norm(v) > 0.04 * max)
}

/* ------------------------------------------------------------------ pieces: ΔA = u × v */

function PiecesMode({ zScale, cfg, patches, bounds, size, panelTop, flipToggle }) {
  const [n, setN] = useState(cfg.pieces ?? 6)
  const [k, setK] = useState(0)
  const [ij, setIJ] = useState(cfg.piece ?? [Math.floor(n / 2), Math.floor(n / 2)])
  const p = patches[Math.min(k, patches.length - 1)]
  const i = Math.min(ij[0], n - 1)
  const j = Math.min(ij[1], n - 1)
  const pc = useMemo(() => {
    if (!p) return null
    return surfacePieces([{ ...p, s0: p.s0 + ((p.s1 - p.s0) * i) / n, s1: p.s0 + ((p.s1 - p.s0) * (i + 1)) / n, t0: p.t0 + ((p.t1 - p.t0) * j) / n, t1: p.t0 + ((p.t1 - p.t0) * (j + 1)) / n }], 1)[0]
  }, [p, i, j, n])
  if (!p || !pc) return <Shell zScale={zScale} bounds={bounds} panel={panelTop} />
  const [rs, rt] = partials(p, pc.s, pc.t)
  const dA = p.flip ? cross(rt, rs) : cross(rs, rt)
  const approx = scale(dA, pc.ds * pc.dt)
  const area = norm(pc.dA)
  const unit = area > 0 ? scale(pc.dA, 1 / area) : [0, 0, 1]
  const L = size * 0.14
  const tip = add(pc.r, scale(unit, L))
  const up = pc.dA[2] > 1e-12 ? 'up (z-component > 0)' : pc.dA[2] < -1e-12 ? 'down (z-component < 0)' : 'sideways (z-component 0)'
  const lab = size * 0.028
  const sTex = `s_{${i}} = ${fmt(pc.s, 3)}`
  const tTex = `t_{${j}} = ${fmt(pc.t, 3)}`
  const name = p.flip ? '\\vec v \\times \\vec u' : '\\vec u \\times \\vec v'

  const overlay = (
    <div className="boxes-readout">
      <div className="result" style={{ color: SC.u }}>
        <Tex>{`\\vec u = \\Delta_s \\vec r = ${vtex(pc.u)}`}</Tex>
      </div>
      <div className="result" style={{ color: SC.v }}>
        <Tex>{`\\vec v = \\Delta_t \\vec r = ${vtex(pc.v)}`}</Tex>
      </div>
      <div className="result big-result" style={{ color: SC.dA }}>
        <Tex>{`\\Delta\\vec A = ${name} = ${vtex(pc.dA, 3)}`}</Tex>
      </div>
      <div className="result">
        <Tex>{`\\|\\Delta \\vec A\\| = ${sig(area)} \\text{ (area of the piece)}`}</Tex>
      </div>
      <div className="result">
        <Tex>{`\\vec r_s \\times \\vec r_t\\, \\Delta s\\, \\Delta t = ${vtex(approx, 3)}`}</Tex>
      </div>
      <div className="help">ΔA points {up}. Its arrow shows the direction only (not to scale).</div>
    </div>
  )

  return (
    <Shell
      zScale={zScale}
      bounds={bounds}
      overlay={overlay}
      stage={
        <>
          <SmoothPatches patches={patches} opacity={0.18} outline={false} />
          <GridLines patches={patches} n={n} />
          <ColoredQuads quads={[pc.corners]} colors={[[0.95, 0.69, 0.2]]} opacity={0.9} />
          <Arrow3D from={pc.r} to={add(pc.r, pc.u)} color={SC.u} width={5} head={Math.min(size * 0.03, norm(pc.u) * 0.4)} />
          <Arrow3D from={pc.r} to={add(pc.r, pc.v)} color={SC.v} width={5} head={Math.min(size * 0.03, norm(pc.v) * 0.4)} />
          <Arrow3D from={pc.r} to={tip} color={SC.dA} width={6} head={size * 0.03} />
          <Label3D position={add(pc.r, scale(pc.u, 1.25))} size={lab} color={SC.u} bold>
            u
          </Label3D>
          <Label3D position={add(pc.r, scale(pc.v, 1.25))} size={lab} color={SC.v} bold>
            v
          </Label3D>
          <Label3D position={add(tip, scale(unit, size * 0.03))} size={lab} color={SC.dA} bold>
            ΔA
          </Label3D>
          <Point3D p={pc.r} color="#222" r={0.03} />
        </>
      }
      panel={
        <>
          {panelTop}
          <Slider label="Pieces per side (n)" value={n} min={1} max={16} step={1} onChange={setN} />
          {patches.length > 1 && (
            <label className="control">
              <span className="control-row">Piece of</span>
              <select value={k} onChange={(e) => setK(Number(e.target.value))}>
                {patches.map((q, m) => (
                  <option key={m} value={m}>
                    {q.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Slider label="Which piece: s" value={i} min={0} max={n - 1} step={1} onChange={(v) => setIJ([v, j])} format={() => <Tex>{sTex}</Tex>} />
          <Slider label="Which piece: t" value={j} min={0} max={n - 1} step={1} onChange={(v) => setIJ([i, v])} format={() => <Tex>{tTex}</Tex>} />
          {flipToggle}
          <details className="more">
            <summary>More</summary>
            <div className="help">As the pieces shrink, ΔA → dA = r_s × r_t ds dt (the last line of the readout).</div>
            {p.dTex && (
              <div className="current-f">
                <Tex>{`\\vec r_s = \\left(${p.dTex.rs.join(',\\; ')}\\right)`}</Tex>
                <Tex>{`\\vec r_t = \\left(${p.dTex.rt.join(',\\; ')}\\right)`}</Tex>
              </div>
            )}
          </details>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ flux: Σ F · ΔA */

function FluxMode({ zScale, cfg, F, field, patches, bounds, size, panelTop, flipToggle }) {
  const [n, setN] = useState(cfg.pieces ?? 6)
  const [arrows, setArrows] = useState(true)
  const [normals, setNormals] = useState(false)
  const [flow, setFlow] = useState(false)
  const pieces = useMemo(() => surfacePieces(patches, n), [patches, n])
  const { sum, vals } = useMemo(() => (F ? pieceFlux(F, pieces) : { sum: NaN, vals: [] }), [F, pieces])
  const exact = useMemo(() => (F && patches.length ? fluxIntegral(F, patches) : { total: NaN, each: [] }), [F, patches])
  const max = Math.max(...vals.map((v) => (Number.isFinite(v) ? Math.abs(v) : 0)), 1e-12)
  const colors = useMemo(() => vals.map((v) => signRGB(v, max)), [vals, max])
  const quads = useMemo(() => pieces.map((pc) => pc.corners), [pieces])
  const items = useMemo(() => coarseArrows(F, pieces, n), [F, pieces, n])
  const maxF = Math.max(...items.map(([, v]) => norm(v)), 1e-12)
  const k = (0.14 * size) / maxF
  const normalItems = useMemo(
    () => (normals ? pieces.filter((pc) => norm(pc.dA) > 0).map((pc) => [pc.r, scale(pc.dA, 1 / norm(pc.dA))]) : []),
    [pieces, normals],
  )

  const overlay = (
    <div className="boxes-readout">
      <div className="result">
        <Tex>{`\\sum \\vec F(\\vec r_{ij}) \\cdot \\Delta\\vec A_{ij} = ${sig(sum)} \\quad (${n} \\times ${n}${patches.length > 1 ? `\\text{ on each of ${patches.length} parts}` : ''})`}</Tex>
      </div>
      <div className="result big-result">
        <Tex>{`\\iint_S \\vec F\\cdot d\\vec A = ${sig(exact.total)}`}</Tex>
      </div>
      <div className="help">Green pieces: F crosses in the direction of ΔA (F · ΔA &gt; 0). Red: the other way. More pieces: the sum gets closer.</div>
    </div>
  )

  return (
    <Shell
      zScale={zScale}
      bounds={bounds}
      overlay={overlay}
      stage={
        <>
          <ColoredQuads quads={quads} colors={colors} opacity={flow ? 0.45 : 0.8} />
          {arrows && <FieldArrows3D items={items} k={k} color={SC.F} opacity={0.95} headMax={size * 0.025} />}
          {normals && <FieldArrows3D items={normalItems} k={size * 0.06} color={SC.dA} opacity={0.9} headMax={size * 0.015} />}
          {flow && F && <FlowThrough F={F} patches={patches} size={size} />}
        </>
      }
      panel={
        <>
          {panelTop}
          <Slider label="Pieces per side (n)" value={n} min={1} max={24} step={1} onChange={setN} />
          <button className={`chip play${flow ? ' on' : ''}`} onClick={() => setFlow((f) => !f)}>
            {flow ? '■ Stop the flow' : '▶ Show the flow'}
          </button>
          {flow && <div className="help flow-help">Dye starts on the surface and F carries it. It turns green on the ΔA side, red on the other side.</div>}
          <div className="toggles">
            <Toggle label="F arrows" checked={arrows} onChange={setArrows} />
          </div>
          <details className="more">
            <summary>More</summary>
            <Toggle label="ΔA directions (purple)" checked={normals} onChange={setNormals} />
            {flipToggle}
            <div className="help">If F is a flow in meters per second and x, y, z are in meters, ∬ F · dA is in m³/s: the volume of fluid crossing S each second.</div>
            {patches.length > 1 && (
              <table className="piece-table">
                <thead>
                  <tr>
                    <th>part</th>
                    <th>∬ F · dA</th>
                  </tr>
                </thead>
                <tbody>
                  {patches.map((p, m) => (
                    <tr key={m}>
                      <td>{p.name}</td>
                      <td>{sig(exact.each[m])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {patches.map(
              (p, m) =>
                p.dTex && (
                  <div key={m} className="current-f">
                    <Tex>{`${patches.length > 1 ? `\\text{${p.name}: }` : ''}\\vec r_s = \\left(${p.dTex.rs.join(',\\; ')}\\right),\\; \\vec r_t = \\left(${p.dTex.rt.join(',\\; ')}\\right)`}</Tex>
                  </div>
                ),
            )}
            {field.ok && <div className="help">dA = r_s × r_t ds dt{patches.some((p) => p.flip) ? ' (r_t × r_s where the orientation is flipped)' : ''}.</div>}
          </details>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ stokes: small loops add up */

// A piece's (s, t) rectangle, inset by `inset` of its size, as a loop on the surface walked
// counter-clockwise around dA (right-hand rule). Returns the 4 corner (s, t) pairs in walking order.
function pieceCorners(p, pc, inset = 0) {
  const s0 = pc.s + inset * pc.ds
  const s1 = pc.s + (1 - inset) * pc.ds
  const t0 = pc.t + inset * pc.dt
  const t1 = pc.t + (1 - inset) * pc.dt
  const cs = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]]
  return p.flip ? [cs[0], cs[3], cs[2], cs[1]] : cs
}
const edgeOf = (p, a, b) => (u) => p.r(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)

/** ∮ around one piece, along its curved edges on the surface. */
function pieceCirculation(F, p, pc) {
  const cs = pieceCorners(p, pc)
  let sum = 0
  for (let e = 0; e < 4; e++) sum += lineIntegral3(F, { r: edgeOf(p, cs[e], cs[(e + 1) % 4]), t0: 0, t1: 1 }, 24)
  return sum
}

/** Points around a piece's inset loop (m per edge), and an arrow along the middle of each edge. */
function pieceLoopPts(p, pc, inset, m = 6) {
  const cs = pieceCorners(p, pc, inset)
  const pts = []
  const arrows = []
  for (let e = 0; e < 4; e++) {
    const f = edgeOf(p, cs[e], cs[(e + 1) % 4])
    for (let k = 0; k < m; k++) pts.push(f(k / m))
    const a = f(0.32)
    const b = f(0.68)
    arrows.push([a, sub(b, a)])
  }
  return { pts, arrows }
}

function StokesMode({ zScale, cfg, F, field, patches, bounds, size, panelTop, flipToggle }) {
  const [n, setN] = useState(cfg.pieces ?? 3)
  const [walk, setWalk] = useState(false)
  const [arrows, setArrows] = useState(false)
  const curl = field.ok ? field.curl.fn : null
  const pieces = useMemo(() => surfacePieces(patches, n), [patches, n])
  const loops = useMemo(() => (F ? pieces.map((pc) => pieceCirculation(F, patches[pc.patch], pc)) : []), [F, pieces, patches])
  const loopSum = loops.reduce((a, b) => a + b, 0)
  // Σ curl F · ΔA with curl F and ΔA = r_s × r_t Δs Δt at the center of each piece.
  const curlSum = useMemo(() => {
    if (!curl) return NaN
    let sum = 0
    for (const pc of pieces) {
      const p = patches[pc.patch]
      const sc = pc.s + pc.ds / 2
      const tc = pc.t + pc.dt / 2
      const v = dot(curl(...p.r(sc, tc)), scale(normalAt(p, sc, tc), pc.ds * pc.dt))
      if (Number.isFinite(v)) sum += v
    }
    return sum
  }, [curl, pieces, patches])
  const exact = useMemo(() => (curl && patches.length ? fluxIntegral(curl, patches) : { total: NaN, each: [] }), [curl, patches])
  const edges = useMemo(() => (patches.length ? surfaceEdges(patches) : { edges: [], boundary: [] }), [patches])
  const lineVal = useMemo(() => (F ? boundaryIntegral(F, edges.boundary) : NaN), [F, edges])
  const max = Math.max(...loops.map((v) => (Number.isFinite(v) ? Math.abs(v) : 0)), 1e-12)
  const tiny = 1e-9 * (1 + max * n * n)

  // Each small loop drawn a little inside its piece, so neighbors' shared edges show as two lines.
  const drawn = useMemo(() => pieces.map((pc) => pieceLoopPts(patches[pc.patch], pc, 0.14)), [pieces, patches])
  const tiles = useMemo(
    () => pieces.map((pc, k) => ({ p: patches[pc.patch], s0: pc.s + 0.14 * pc.ds, s1: pc.s + 0.86 * pc.ds, t0: pc.t + 0.14 * pc.dt, t1: pc.t + 0.86 * pc.dt, color: signRGB(Math.abs(loops[k]) < tiny ? 0 : loops[k], max) })),
    [pieces, patches, loops, max, tiny],
  )
  const loopArrows = useMemo(() => {
    const plus = []
    const minus = []
    const zero = []
    drawn.forEach((d, k) => (Math.abs(loops[k]) < tiny ? zero : loops[k] > 0 ? plus : minus).push(...d.arrows))
    return { plus, minus, zero }
  }, [drawn, loops, tiny])
  const head = Math.min(size * 0.03, (size * 0.3) / n)
  const items = useMemo(() => (arrows ? coarseArrows(F, surfacePieces(patches, 6), 6) : []), [F, patches, arrows])
  const maxF = Math.max(...items.map(([, v]) => norm(v)), 1e-12)

  // Direction arrows on the boundary C.
  const cArrows = edges.boundary.map((e) => {
    const a = e.path.r(0.5)
    const b = e.path.r(0.53)
    const d = sub(b, a)
    const L = norm(d) || 1
    return [a, scale(d, (size * 0.06) / L)]
  })
  const z = (v) => (Math.abs(v) < tiny ? 0 : v)

  const overlay = (
    <div className="boxes-readout">
      <div className="result">
        <Tex>{`\\sum \\text{curl}\\,\\vec F_{ij}\\cdot \\Delta \\vec A_{ij} = ${sig(z(curlSum))}, \\quad \\sum \\oint_{\\text{small loops}} \\vec F\\cdot d\\vec r = ${sig(z(loopSum))}`}</Tex>
      </div>
      <div className="result big-result">
        <Tex>{`\\iint_S \\text{curl}\\,\\vec F\\cdot d\\vec A = ${sig(z(exact.total))}`}</Tex>
      </div>
      <div className="result big-result" style={{ color: SC.path }}>
        <Tex>{`\\oint_C \\vec F\\cdot d\\vec r = ${sig(z(lineVal))}`}</Tex>
      </div>
      <div className="help">Each small loop ≈ curl F · ΔA (green: positive, red: negative). Inside edges are walked both ways and cancel, so the small loops add up to ∮ around the edge C.</div>
    </div>
  )

  return (
    <Shell
      zScale={zScale}
      bounds={bounds}
      overlay={overlay}
      stage={
        <>
          <SmoothPatches patches={patches} opacity={0.08} outline={false} />
          <PieceTiles tiles={tiles} opacity={0.6} />
          <LoopLines loops={drawn.map((d) => d.pts)} />
          <FieldArrows3D items={loopArrows.plus} k={1} color={SC.plus} opacity={1} headMax={head} />
          <FieldArrows3D items={loopArrows.minus} k={1} color={SC.minus} opacity={1} headMax={head} />
          <FieldArrows3D items={loopArrows.zero} k={1} color="#6b7682" opacity={1} headMax={head} />
          {edges.boundary.map((e, m) => (
            <Curve3D key={m} points={e.pts} color={SC.path} width={6} />
          ))}
          <FieldArrows3D items={cArrows} k={1} color={SC.path} opacity={1} headMax={size * 0.04} />
          {arrows && <FieldArrows3D items={items} k={(0.12 * size) / maxF} color={SC.F} opacity={0.9} headMax={size * 0.02} />}
          {walk && <LoopWalkers loops={drawn.map((d) => d.pts)} size={Math.max(size * 0.014, 0.02)} color="#111" perLoop={2} speed={0.12} />}
        </>
      }
      panel={
        <>
          {panelTop}
          <Slider label="Small loops per side (n)" value={n} min={1} max={12} step={1} onChange={setN} />
          <button className={`chip play${walk ? ' on' : ''}`} onClick={() => setWalk((w) => !w)}>
            {walk ? '■ Stop' : '▶ Walk the small loops'}
          </button>
          {walk && <div className="help flow-help">On every inside edge two dots pass each other going opposite ways: those parts of ∮ cancel.</div>}
          <div className="toggles">
            <Toggle label="F arrows" checked={arrows} onChange={setArrows} />
          </div>
          <details className="more">
            <summary>More</summary>
            {field.ok && (
              <div className="current-f">
                <Tex>{`\\text{curl}\\,\\vec F = \\left(${field.curl.tex.join(',\; ')}\\right)`}</Tex>
              </div>
            )}
            {flipToggle}
            <div className="help">C goes around by the right-hand rule: thumb along dA, fingers along C. In the sum, curl F and ΔA = r_s × r_t Δs Δt are taken at the center of each piece.</div>
            {patches.length > 1 && (
              <table className="piece-table">
                <thead>
                  <tr>
                    <th>part</th>
                    <th>∬ curl F · dA</th>
                  </tr>
                </thead>
                <tbody>
                  {patches.map((p, m) => (
                    <tr key={m}>
                      <td>{p.name}</td>
                      <td>{sig(z(exact.each[m]))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </details>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ layout */

function Shell({ bounds, zScale = 1, overlay = null, stage = null, panel }) {
  return (
    <div className="explorer">
      <div className="stage">
        <Viewer3D bounds={bounds} zScale={zScale} overlay={overlay}>
          {/* Children draw in true coordinates; the group squashes z (so P() must not squash again). */}
          <group scale={[1, 1, zScale]}>
            <ViewContext.Provider value={{ zScale: 1, bounds }}>{stage}</ViewContext.Provider>
          </group>
        </Viewer3D>
      </div>
      <aside className="panel">{panel}</aside>
    </div>
  )
}

