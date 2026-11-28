import { create, all } from 'mathjs'
import { compileFormula } from './formula.js'
import { num } from './integrals.js'
import { add, sub, scale, dot, cross, norm, lineIntegral3 } from './vec3.js'

const math = create(all)

/**
 * Parametric surfaces r(s, t) (Topics 19, 20, 23).
 *
 * A surface is one or more patches (a cylinder's side and top are two patches):
 *   { name, r: ['s + 1', 't', 's^2 + t^2'], s: [0, 1], t: ['-1', '1'], flip }
 * The worksheet's small piece at (s_i, t_j) has sides u = Δ_s r = r(s_{i+1}, t_j) − r(s_i, t_j) and
 * v = Δ_t r = r(s_i, t_{j+1}) − r(s_i, t_j), and ΔA = u × v (flip: v × u, the other side).
 * As the pieces shrink, ΔA → dA = r_s × r_t ds dt.
 *
 * A compiled patch: { name, r(s, t) → [x, y, z], rs, rt (partials), s0, s1, t0, t1, flip, tex? }.
 * Patches built in code (the faces of a solid) may leave out rs, rt: central differences are used.
 */

const VARS = ['s', 't']

/** Compile patch specs → { ok, patches } or { ok: false, error }. */
export function compileSurface(specs) {
  const patches = []
  for (const [k, spec] of (specs ?? []).entries()) {
    const label = specs.length > 1 ? `${spec.name ?? `Piece ${k + 1}`}: ` : ''
    const c = spec.r.map((f) => compileFormula(f, VARS))
    const bad = c.findIndex((r) => !r.ok)
    if (bad >= 0) return { ok: false, error: `${label}${['x', 'y', 'z'][bad]}(s, t): ${c[bad].error}` }
    const [s0, s1, t0, t1] = [...spec.s, ...spec.t].map(num)
    if (![s0, s1, t0, t1].every(Number.isFinite)) return { ok: false, error: `${label}the s and t limits must be numbers` }
    if (!(s0 < s1 && t0 < t1)) return { ok: false, error: `${label}the limits need from < to` }
    let rs = null
    let rt = null
    let dTex = null
    try {
      const ds = c.map((r) => math.simplify(math.derivative(r.node, 's')))
      const dt = c.map((r) => math.simplify(math.derivative(r.node, 't')))
      const fs = ds.map((n) => n.compile())
      const ft = dt.map((n) => n.compile())
      const ev = (code, s, t) => {
        const v = code.evaluate({ s, t })
        return typeof v === 'number' ? v : NaN
      }
      rs = (s, t) => fs.map((f) => ev(f, s, t))
      rt = (s, t) => ft.map((f) => ev(f, s, t))
      const tx = (n) => texOf(n)
      dTex = { rs: ds.map(tx), rt: dt.map(tx) }
    } catch {
      // fall back to differences
    }
    patches.push({
      name: spec.name ?? (specs.length > 1 ? `Piece ${k + 1}` : 'S'),
      r: (s, t) => [c[0].fn(s, t), c[1].fn(s, t), c[2].fn(s, t)],
      rs,
      rt,
      s0,
      s1,
      t0,
      t1,
      flip: !!spec.flip,
      tex: `\\vec r(s, t) = \\left(${c.map((r) => r.tex).join(',\\; ')}\\right)`,
      dTex,
    })
  }
  if (!patches.length) return { ok: false, error: 'No surface' }
  return { ok: true, patches }
}

function texOf(node) {
  try {
    return node
      .toTex({ parenthesis: 'auto', implicit: 'hide' })
      .replace(/\\mathrm\{([ts])\}/g, '{$1}') // math.js typesets t, s as units (tonne, second)
      .replace(/~\\(sin|cos|tan)/g, '\\,\\$1')
  } catch {
    return node.toString()
  }
}

/** r_s and r_t at (s, t): exact partials when known, else central differences. */
export function partials(p, s, t) {
  if (p.rs && p.rt) {
    const a = p.rs(s, t)
    const b = p.rt(s, t)
    if (a.every(Number.isFinite) && b.every(Number.isFinite)) return [a, b]
  }
  const hs = (p.s1 - p.s0) * 1e-5
  const ht = (p.t1 - p.t0) * 1e-5
  const s1 = Math.min(p.s1, s + hs)
  const s0 = Math.max(p.s0, s - hs)
  const t1 = Math.min(p.t1, t + ht)
  const t0 = Math.max(p.t0, t - ht)
  return [scale(sub(p.r(s1, t), p.r(s0, t)), 1 / (s1 - s0)), scale(sub(p.r(s, t1), p.r(s, t0)), 1 / (t1 - t0))]
}

/** dA / (ds dt) = r_s × r_t (or r_t × r_s when flipped). */
export function normalAt(p, s, t) {
  const [a, b] = partials(p, s, t)
  return p.flip ? cross(b, a) : cross(a, b)
}

/**
 * The worksheet's pieces: n × m per patch. Each piece: { patch, i, j, s, t, ds, dt, r (corner r_ij),
 * u, v, dA (= u × v, or v × u when flipped), corners [4 points, counter-clockwise around dA] }.
 */
export function surfacePieces(patches, n, m = n) {
  const out = []
  patches.forEach((p, k) => {
    const ds = (p.s1 - p.s0) / n
    const dt = (p.t1 - p.t0) / m
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const s = p.s0 + i * ds
        const t = p.t0 + j * dt
        const r00 = p.r(s, t)
        const r10 = p.r(s + ds, t)
        const r11 = p.r(s + ds, t + dt)
        const r01 = p.r(s, t + dt)
        const u = sub(r10, r00)
        const v = sub(r01, r00)
        const dA = p.flip ? cross(v, u) : cross(u, v)
        const corners = p.flip ? [r00, r01, r11, r10] : [r00, r10, r11, r01]
        out.push({ patch: k, i, j, s, t, ds, dt, r: r00, u, v, dA, corners })
      }
  })
  return out
}

/** Σ F(r_ij) · ΔA_ij over the pieces (the worksheet's sum). */
export function pieceFlux(F, pieces) {
  let sum = 0
  const vals = pieces.map((pc) => {
    const f = F(...pc.r)
    const v = dot(f, pc.dA)
    if (Number.isFinite(v)) sum += v
    return v
  })
  return { sum, vals }
}

// Gauss–Legendre, 6 points.
const GX = [-0.932469514203152, -0.661209386466265, -0.238619186083197, 0.238619186083197, 0.661209386466265, 0.932469514203152]
const GW = [0.171324492379170, 0.360761573048139, 0.467913934572691, 0.467913934572691, 0.360761573048139, 0.171324492379170]

/** ∬_S G · dA = ∬ G(r(s, t)) · (r_s × r_t) ds dt over every patch (Gauss, panels² per patch). */
export function fluxIntegral(G, patches, panels = 12) {
  let total = 0
  const each = patches.map((p) => {
    let s = 0
    const hs = (p.s1 - p.s0) / panels
    const ht = (p.t1 - p.t0) / panels
    for (let a = 0; a < panels; a++)
      for (let b = 0; b < panels; b++)
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 6; j++) {
            const ss = p.s0 + (a + 0.5 + GX[i] / 2) * hs
            const tt = p.t0 + (b + 0.5 + GX[j] / 2) * ht
            const v = dot(G(...p.r(ss, tt)), normalAt(p, ss, tt))
            if (Number.isFinite(v)) s += GW[i] * GW[j] * v
          }
    s *= (hs * ht) / 4
    total += s
    return s
  })
  return { total, each }
}

/** Surface area ∬ ‖dA‖ of each patch. */
export function surfaceArea(patches, panels = 12) {
  return patches.map((p) => {
    let s = 0
    const hs = (p.s1 - p.s0) / panels
    const ht = (p.t1 - p.t0) / panels
    for (let a = 0; a < panels; a++)
      for (let b = 0; b < panels; b++)
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 6; j++) {
            const ss = p.s0 + (a + 0.5 + GX[i] / 2) * hs
            const tt = p.t0 + (b + 0.5 + GX[j] / 2) * ht
            const v = norm(normalAt(p, ss, tt))
            if (Number.isFinite(v)) s += GW[i] * GW[j] * v
          }
    return (s * hs * ht) / 4
  })
}

/**
 * The four edges of each patch's (s, t) rectangle, walked counter-clockwise around dA (right-hand
 * rule), as paths { r(τ), t0: 0, t1: 1 }. Edges that are a single point (the tip of a cone) or that are
 * walked twice in opposite directions (a seam where θ = 0 meets θ = 2π, or the rim a cylinder's side
 * shares with its top) are inner edges; the rest make the boundary C.
 * Returns { edges: [{ path, pts, inner }], boundary: [edges with !inner] }.
 */
export function surfaceEdges(patches, n = 48) {
  const edges = []
  for (const p of patches) {
    const S = (u) => p.s0 + (p.s1 - p.s0) * u
    const T = (u) => p.t0 + (p.t1 - p.t0) * u
    let list = [
      (u) => p.r(S(u), p.t0),
      (u) => p.r(p.s1, T(u)),
      (u) => p.r(S(1 - u), p.t1),
      (u) => p.r(p.s0, T(1 - u)),
    ]
    if (p.flip) list = list.reverse().map((f) => (u) => f(1 - u))
    for (const f of list) {
      const pts = []
      for (let i = 0; i <= n; i++) pts.push(f(i / n))
      edges.push({ path: { r: f, t0: 0, t1: 1 }, pts })
    }
  }
  // Size of the whole surface, for tolerances.
  const all = edges.flatMap((e) => e.pts).filter((q) => q.every(Number.isFinite))
  const lo = [0, 1, 2].map((k) => Math.min(...all.map((q) => q[k])))
  const hi = [0, 1, 2].map((k) => Math.max(...all.map((q) => q[k])))
  const size = Math.max(norm(sub(hi, lo)), 1e-9)
  const tol = size * 1e-4
  const length = (pts) => pts.slice(1).reduce((L, q, i) => L + norm(sub(q, pts[i])), 0)
  const distToPolyline = (q, pts) => {
    let best = Infinity
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const d = sub(pts[i + 1], a)
      const L2 = dot(d, d)
      const w = L2 > 0 ? Math.max(0, Math.min(1, dot(sub(q, a), d) / L2)) : 0
      best = Math.min(best, norm(sub(q, add(a, scale(d, w)))))
    }
    return best
  }
  edges.forEach((e, i) => {
    if (!(length(e.pts) > tol * 10)) {
      e.inner = true
      return
    }
    // Walked the other way by another edge? Test a few points and the direction.
    const probes = [0.2, 0.5, 0.8].map((u) => e.path.r(u))
    const dir = sub(e.path.r(0.55), e.path.r(0.45))
    e.inner = edges.some(
      (o, j) =>
        j !== i &&
        probes.every((q) => distToPolyline(q, o.pts) < tol * 10) &&
        (() => {
          // direction of o near probes[1]
          let bi = 0
          let bd = Infinity
          o.pts.forEach((q, k) => {
            const d = norm(sub(q, probes[1]))
            if (d < bd) (bd = d), (bi = k)
          })
          const a = o.pts[Math.max(0, bi - 1)]
          const b = o.pts[Math.min(o.pts.length - 1, bi + 1)]
          return dot(sub(b, a), dir) < 0
        })(),
    )
  })
  return { edges, boundary: edges.filter((e) => !e.inner) }
}

/** ∮_C F · dr around the boundary edges. */
export function boundaryIntegral(F, boundary, N = 2000) {
  return boundary.reduce((s, e) => s + lineIntegral3(F, e.path, N), 0)
}

/** Sample a patch on an (N+1)² grid → Float32Array of xyz (bad points copy the last good one). */
export function patchGrid(p, N = 40) {
  const pts = new Float32Array((N + 1) * (N + 1) * 3)
  let k = 0
  let last = null
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      let q = p.r(p.s0 + ((p.s1 - p.s0) * i) / N, p.t0 + ((p.t1 - p.t0) * j) / N)
      if (q.every(Number.isFinite)) last = q
      else q = last ?? [0, 0, 0]
      pts[k++] = q[0]
      pts[k++] = q[1]
      pts[k++] = q[2]
    }
  return { pts, N }
}

/** Bounding box of patches: { x, y, z } ranges. */
export function surfaceBox(patches, N = 24) {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (const p of patches) {
    const { pts } = patchGrid(p, N)
    for (let k = 0; k < pts.length; k += 3)
      for (let c = 0; c < 3; c++) (lo[c] = Math.min(lo[c], pts[k + c])), (hi[c] = Math.max(hi[c], pts[k + c]))
  }
  return { x: [lo[0], hi[0]], y: [lo[1], hi[1]], z: [lo[2], hi[2]] }
}

/** Two unit vectors e1, e2 with e1 × e2 = a/‖a‖ (a square perpendicular to a, walked by the right-hand rule). */
export function frame(a) {
  const n = scale(a, 1 / (norm(a) || 1))
  const helper = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]
  let e1 = cross(helper, n)
  e1 = scale(e1, 1 / norm(e1))
  const e2 = cross(n, e1)
  return [e1, e2, n]
}
