import { compileFormula } from './formula.js'
import { num } from './integrals.js'

/**
 * Solid regions R in 3-space written as triple iterated integrals, the way the worksheets write them
 * (Topics 22, 24).
 *
 *   { coords: 'rect' | 'cyl' | 'sph', order: ['z', 'y', 'x'],          // d(inner) d(middle) d(outer), as written
 *     outer: [a, b], middle: ['0', 'x'], inner: ['-x', 'y'] }
 *
 * means ∫_a^b ∫_{middle lo}^{middle hi} ∫_{inner lo}^{inner hi} … d(inner) d(middle) d(outer).
 * Outer limits are numbers (or text like 'pi/6'); middle limits may use the outer variable;
 * inner limits may use the outer and middle variables.
 * Variables: rect x, y, z · cyl r, theta, z · sph rho, theta, phi (θ, ρ, φ accepted).
 * The integrand f may use x, y, z, r, theta, rho, phi together. In cyl/sph the r or ρ² sin φ is added
 * automatically (like Topic 16's polar integrals): ∭ f dV.
 */

export const SYSTEMS = {
  rect: { vars: ['x', 'y', 'z'], jac: () => 1, jacTex: '' },
  cyl: { vars: ['r', 'theta', 'z'], jac: (u) => u[0], jacTex: 'r' },
  sph: { vars: ['rho', 'theta', 'phi'], jac: (u) => u[0] * u[0] * Math.sin(u[2]), jacTex: '\\rho^2 \\sin\\phi' },
}
export const VAR_TEX = { x: 'x', y: 'y', z: 'z', r: 'r', theta: '\\theta', rho: '\\rho', phi: '\\phi' }
export const VAR_TEXT = { x: 'x', y: 'y', z: 'z', r: 'r', theta: 'θ', rho: 'ρ', phi: 'φ' }

const greek = (s) =>
  String(s)
    .replace(/θ/g, 'theta')
    .replace(/ρ/g, 'rho')
    .replace(/φ|ϕ/g, 'phi')
    .replace(/π/g, 'pi')

/** Native coordinates of the system → (x, y, z). */
export function toXYZ(coords, u) {
  if (coords === 'cyl') return [u[0] * Math.cos(u[1]), u[0] * Math.sin(u[1]), u[2]]
  if (coords === 'sph') {
    const s = Math.sin(u[2])
    return [u[0] * s * Math.cos(u[1]), u[0] * s * Math.sin(u[1]), u[0] * Math.cos(u[2])]
  }
  return u
}

/**
 * Compile the bounds → { ok, coords, order, a, b, mLo(o), mHi(o), iLo(o, m), iHi(o, m), tex: {...},
 * native(o, m, i) → [u1, u2, u3] in the system's order, xyz(o, m, i) } or { ok: false, error }.
 */
export function compileTriple(B) {
  const sys = SYSTEMS[B?.coords ?? 'rect']
  if (!sys) return { ok: false, error: 'Unknown coordinate system' }
  const order = B.order ?? []
  if (order.length !== 3 || new Set(order).size !== 3 || !order.every((v) => sys.vars.includes(v)))
    return { ok: false, error: `The order must use each of ${sys.vars.map((v) => VAR_TEXT[v]).join(', ')} once` }
  const [vi, vm, vo] = order
  const a = num(greek(B.outer[0]))
  const b = num(greek(B.outer[1]))
  if (!Number.isFinite(a) || !Number.isFinite(b) || !(a < b))
    return { ok: false, error: `The outer limits (${VAR_TEXT[vo]}) must be numbers with from < to` }
  const ml = compileFormula(greek(B.middle[0]), [vo])
  const mh = compileFormula(greek(B.middle[1]), [vo])
  if (!ml.ok || !mh.ok) return { ok: false, error: `Middle limits (${VAR_TEXT[vm]}): ${(ml.ok ? mh : ml).error}` }
  const il = compileFormula(greek(B.inner[0]), [vo, vm])
  const ih = compileFormula(greek(B.inner[1]), [vo, vm])
  if (!il.ok || !ih.ok) return { ok: false, error: `Inner limits (${VAR_TEXT[vi]}): ${(il.ok ? ih : il).error}` }
  const pos = sys.vars.map((v) => order.indexOf(v)) // where each native coordinate sits in (inner, middle, outer)
  const native = (o, m, i) => {
    const omi = [i, m, o]
    return pos.map((p) => omi[p])
  }
  const coords = B.coords ?? 'rect'
  return {
    ok: true,
    coords,
    order,
    sys,
    a,
    b,
    mLo: ml.fn,
    mHi: mh.fn,
    iLo: il.fn,
    iHi: ih.fn,
    tex: { mLo: ml.tex, mHi: mh.tex, iLo: il.tex, iHi: ih.tex },
    native,
    xyz: (o, m, i) => toXYZ(coords, native(o, m, i)),
    // (inner, middle, outer) values of a native point
    omi: (u) => [u[sys.vars.indexOf(vo)], u[sys.vars.indexOf(vm)], u[sys.vars.indexOf(vi)]],
  }
}

/** f(x, y, z, r, theta, rho, phi) → { ...compiled, at(u) for native coordinates u of the system }. */
export function compileIntegrand3(text, coords = 'rect') {
  const c = compileFormula(greek(text), ['x', 'y', 'z', 'r', 'theta', 'rho', 'phi'])
  if (!c.ok) return c
  const all = (x, y, z) => {
    const r = Math.hypot(x, y)
    return c.fn(x, y, z, r, Math.atan2(y, x), Math.hypot(r, z), Math.atan2(r, z))
  }
  const at =
    coords === 'cyl'
      ? (u) => {
          const [x, y, z] = toXYZ('cyl', u)
          return c.fn(x, y, z, u[0], u[1], Math.hypot(u[0], z), Math.atan2(u[0], z))
        }
      : coords === 'sph'
        ? (u) => {
            const [x, y, z] = toXYZ('sph', u)
            return c.fn(x, y, z, u[0] * Math.sin(u[2]), u[1], u[0], u[2])
          }
        : (u) => all(u[0], u[1], u[2])
  return { ...c, at, xyz: all }
}

// Gauss–Legendre, 8 points.
const GX = [-0.9602898564975363, -0.7966664774136267, -0.525532409916329, -0.1834346424956498, 0.1834346424956498, 0.525532409916329, 0.7966664774136267, 0.9602898564975363]
const GW = [0.1012285362903763, 0.2223810344533745, 0.313706645877887, 0.362683783378362, 0.362683783378362, 0.313706645877887, 0.2223810344533745, 0.1012285362903763]
// x = a + (b − a)(1 − cos πu)/2 puts more points near the ends, where limits like √(9 − y²) change
// fastest (an exact substitution, so smooth integrands still come out right).
function gauss(f, a, b, panels) {
  let s = 0
  const h = 1 / panels
  for (let p = 0; p < panels; p++) {
    const c = (p + 0.5) * h
    for (let k = 0; k < 8; k++) {
      const u = c + (GX[k] * h) / 2
      const w = ((b - a) * Math.PI * Math.sin(Math.PI * u)) / 2
      s += GW[k] * w * f(a + ((b - a) * (1 - Math.cos(Math.PI * u))) / 2)
    }
  }
  return (s * h) / 2
}

/** The triple integral exactly as written (with r or ρ² sin φ in cyl/sph). Reversed limits count negative. */
export function iterated3(tb, F) {
  return gauss(
    (o) => {
      const ml = tb.mLo(o)
      const mh = tb.mHi(o)
      if (!Number.isFinite(ml) || !Number.isFinite(mh)) return 0
      return gauss(
        (m) => {
          const il = tb.iLo(o, m)
          const ih = tb.iHi(o, m)
          if (!Number.isFinite(il) || !Number.isFinite(ih)) return 0
          return gauss(
            (i) => {
              const u = tb.native(o, m, i)
              const v = F.at(u) * tb.sys.jac(u)
              return Number.isFinite(v) ? v : 0
            },
            il,
            ih,
            2,
          )
        },
        ml,
        mh,
        4,
      )
    },
    tb.a,
    tb.b,
    16,
  )
}

/** Volume of R (f = 1). */
export const volume3 = (tb) => iterated3(tb, { at: () => 1 })

/** Range of each native coordinate over R (sampled through the bounds). */
export function nativeBox(tb, n = 24) {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (let a = 0; a <= n; a++) {
    const o = tb.a + ((tb.b - tb.a) * a) / n
    const ml = tb.mLo(o)
    const mh = tb.mHi(o)
    if (!Number.isFinite(ml) || !Number.isFinite(mh)) continue
    for (let b = 0; b <= n; b++) {
      const m = ml + ((mh - ml) * b) / n
      for (const i of [tb.iLo(o, m), tb.iHi(o, m)]) {
        if (!Number.isFinite(i)) continue
        const u = tb.native(o, m, i)
        for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], u[k])), (hi[k] = Math.max(hi[k], u[k]))
      }
    }
  }
  if (tb.coords !== 'rect') lo[0] = Math.max(0, lo[0]) // r, ρ ≥ 0
  return { lo, hi }
}

/** Bounding box of R in (x, y, z), from points on its faces. */
export function xyzBox(tb, faces) {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (const f of faces)
    for (let k = 0; k < f.pts.length; k += 3)
      for (let c = 0; c < 3; c++) {
        const v = f.pts[k + c]
        if (Number.isFinite(v)) (lo[c] = Math.min(lo[c], v)), (hi[c] = Math.max(hi[c], v))
      }
  return { x: [lo[0], hi[0]], y: [lo[1], hi[1]], z: [lo[2], hi[2]] }
}

/**
 * Is the native point u inside R? Returns +1 (inside, limits in order), −1 (inside but a limit pair is
 * reversed there, so the written integral counts it negative), or 0 (outside).
 */
export function insideSign(tb, u) {
  const [o, m, i] = tb.omi(u)
  if (o < tb.a - 1e-12 || o > tb.b + 1e-12) return 0
  const ml = tb.mLo(o)
  const mh = tb.mHi(o)
  if (!(m >= Math.min(ml, mh) - 1e-12 && m <= Math.max(ml, mh) + 1e-12)) return 0
  const il = tb.iLo(o, m)
  const ih = tb.iHi(o, m)
  if (!(i >= Math.min(il, ih) - 1e-12 && i <= Math.max(il, ih) + 1e-12)) return 0
  return (mh >= ml ? 1 : -1) * (ih >= il ? 1 : -1)
}

/**
 * Cut the native box of R into n × n × n pieces; keep a piece when its center is in R.
 * Rectangular pieces are boxes Δx Δy Δz; cylindrical/spherical pieces are curved (Δr Δθ Δz, Δρ Δθ Δφ).
 * Each piece: { u0: [3] (low corner), d: [3] (Δ's), v: f(center), w: weight J·Δ1Δ2Δ3·sign }.
 * sum = Σ f(center) · J(center) · Δ1Δ2Δ3 (· sign).
 */
export function pieceSum(tb, F, n) {
  const { lo, hi } = nativeBox(tb)
  const d = [0, 1, 2].map((k) => (hi[k] - lo[k]) / n)
  const pieces = []
  let sum = 0
  let negative = false
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++)
      for (let c = 0; c < n; c++) {
        const u0 = [lo[0] + a * d[0], lo[1] + b * d[1], lo[2] + c * d[2]]
        const uc = u0.map((v, k) => v + d[k] / 2)
        const s = insideSign(tb, uc)
        if (!s) continue
        const v = F.at(uc)
        if (!Number.isFinite(v)) continue
        const w = s * tb.sys.jac(uc) * d[0] * d[1] * d[2]
        if (s < 0) negative = true
        sum += v * w
        pieces.push({ u0, d, v, w })
      }
  return { sum, pieces, d, lo, hi, negative }
}

/**
 * The faces of R as parametric patches over (s, t) ∈ [0, 1]² (outer = a, outer = b, middle = lo/hi,
 * inner = lo/hi). Each face: { name, pts: Float32 xyz grid (N+1)², N }.
 */
// Parameters are kept a hair inside [0, 1], so limits like √(25 − x² − y²) are not evaluated
// just outside their domain by rounding (which would give NaN).
const EPS = 1e-12
const lerp = (p, q, t) => p + (q - p) * (EPS + (1 - 2 * EPS) * t)

/** Fill an (N+1)² grid of xyz points; a point that is still undefined copies the last good one. */
function fillGrid(N, at) {
  const pts = new Float32Array((N + 1) * (N + 1) * 3)
  let k = 0
  let last = null
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      let p = at(i / N, j / N)
      if (p.every(Number.isFinite)) last = p
      else p = last ?? [0, 0, 0]
      pts[k++] = p[0]
      pts[k++] = p[1]
      pts[k++] = p[2]
    }
  return pts
}

/**
 * The six faces of R as maps (s, t) ∈ [0, 1]² → native (outer, middle, inner) values; `side` says which
 * variable is held at its lower (0) or upper (1) limit.
 */
export function faceMaps(tb) {
  const L = lerp
  return [
    ...[['outer lo', 0], ['outer hi', 1]].map(([name, side]) => ({
      name,
      held: 0,
      side,
      omi: (s, t) => {
        const o = L(tb.a, tb.b, side)
        const m = L(tb.mLo(o), tb.mHi(o), s)
        return [o, m, L(tb.iLo(o, m), tb.iHi(o, m), t)]
      },
    })),
    ...[['middle lo', 0], ['middle hi', 1]].map(([name, side]) => ({
      name,
      held: 1,
      side,
      omi: (s, t) => {
        const o = L(tb.a, tb.b, s)
        const m = L(tb.mLo(o), tb.mHi(o), side)
        return [o, m, L(tb.iLo(o, m), tb.iHi(o, m), t)]
      },
    })),
    ...[['inner lo', 0], ['inner hi', 1]].map(([name, side]) => ({
      name,
      held: 2,
      side,
      omi: (s, t) => {
        const o = L(tb.a, tb.b, s)
        const m = L(tb.mLo(o), tb.mHi(o), t)
        return [o, m, L(tb.iLo(o, m), tb.iHi(o, m), side)]
      },
    })),
  ]
}

export function solidFaces(tb, N = 36) {
  return faceMaps(tb).map((f) => ({
    name: f.name,
    pts: fillGrid(N, (s, t) => tb.xyz(...f.omi(s, t))),
    N,
  }))
}

/**
 * The boundary S of R as surface patches over [0, 1]² (lib/surface.js), each turned to face outward.
 * Faces that are a point or a line (ρ = 0, the z-axis at φ = 0) and seams (θ = 0 and θ = 2π, walked
 * both ways) are left out: their flux is 0 or cancels.
 */
export function solidPatches(tb) {
  const maps = faceMaps(tb)
  const out = []
  const grids = maps.map((f) => {
    const g = []
    for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) g.push(tb.xyz(...f.omi(i / 6, j / 6)))
    return g
  })
  const all = grids.flat().filter((p) => p.every(Number.isFinite))
  const size = Math.max(...[0, 1, 2].map((k) => Math.max(...all.map((p) => p[k])) - Math.min(...all.map((p) => p[k]))), 1e-9)
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
  maps.forEach((f, k) => {
    // (1 − cos πs)/2: more points near the edges, where √ limits are steep (better flux numbers).
    const ease = (u) => (1 - Math.cos(Math.PI * u)) / 2
    const r = (s, t) => tb.xyz(...f.omi(ease(s), ease(t)))
    // Seam: another face with the same points.
    const seam = maps.some((_, j) => j !== k && grids[j].every((q, i) => dist(q, grids[k][i]) < size * 1e-6))
    if (seam) return
    // Area and orientation from a few sample points: inward = the held variable moving off its limit.
    let area = 0
    let vote = 0
    for (const s of [0.2, 0.5, 0.8])
      for (const t of [0.2, 0.5, 0.8]) {
        const h = 1e-4
        const rs = r(s + h, t).map((v, c) => (v - r(s - h, t)[c]) / (2 * h))
        const rt = r(s, t + h).map((v, c) => (v - r(s, t - h)[c]) / (2 * h))
        const n = [rs[1] * rt[2] - rs[2] * rt[1], rs[2] * rt[0] - rs[0] * rt[2], rs[0] * rt[1] - rs[1] * rt[0]]
        if (!n.every(Number.isFinite)) continue
        area += Math.hypot(...n)
        const omi = f.omi(s, t)
        const dv = 1e-4 * size
        const up = [...omi]
        const dn = [...omi]
        up[f.held] += dv
        dn[f.held] -= dv
        const d = tb.xyz(...up).map((v, c) => v - tb.xyz(...dn)[c])
        // Which way is "into R" from this face: increasing the held variable if it sits at its lower
        // limit and the limits are in order.
        const o = omi[0]
        const lims = [[tb.a, tb.b], [tb.mLo(o), tb.mHi(o)], [tb.iLo(o, omi[1]), tb.iHi(o, omi[1])]][f.held]
        const inward = (f.side === 0 ? 1 : -1) * Math.sign(lims[1] - lims[0])
        const v = inward * (n[0] * d[0] + n[1] * d[1] + n[2] * d[2])
        if (Number.isFinite(v)) vote += v
      }
    if (!(area > size * size * 1e-6)) return
    out.push({ name: f.name, r, s0: 0, s1: 1, t0: 0, t1: 1, flip: vote > 0 })
  })
  return out
}

/** The slice of R at outer = o: a patch over (middle, inner). */
export function sliceFace(tb, o, N = 30) {
  const ml = tb.mLo(o)
  const mh = tb.mHi(o)
  const pts = fillGrid(N, (s, t) => {
    const m = lerp(ml, mh, s)
    return tb.xyz(o, m, lerp(tb.iLo(o, m), tb.iHi(o, m), t))
  })
  return { pts, N }
}

/** The inner "stick" at (o, m): points from the inner lower limit to the inner upper limit. */
export function innerStick(tb, o, m, n = 48) {
  const il = tb.iLo(o, m)
  const ih = tb.iHi(o, m)
  const out = []
  for (let k = 0; k <= n; k++) out.push(tb.xyz(o, m, lerp(il, ih, k / n)))
  return { pts: out.filter((p) => p.every(Number.isFinite)), lo: il, hi: ih }
}

/** TeX for the triple integral as written. */
export function tripleTex(B, tb, fTex) {
  const t = (v) => texLimit(v)
  const d = tb.order.map((v) => `d${VAR_TEX[v]}`).join('\\,')
  const j = tb.sys.jacTex
  const body = !j ? fTex : fTex === '1' ? j : /^[\d.]+$/.test(fTex) ? `${fTex}\\, ${j}` : `\\left(${fTex}\\right) ${j}`
  return `\\int_{${t(B.outer[0])}}^{${t(B.outer[1])}} \\int_{${tb.tex.mLo}}^{${tb.tex.mHi}} \\int_{${tb.tex.iLo}}^{${tb.tex.iHi}} ${body} \\; ${d}`
}

function texLimit(v) {
  if (typeof v === 'number') {
    const m = v / Math.PI
    if (Math.abs(v) > 1e-9 && Math.abs(m * 12 - Math.round(m * 12)) < 1e-9 && Math.abs(v - Math.round(v)) > 1e-9) {
      let p = Math.round(m * 12)
      let q = 12
      const g = (a, b) => (b ? g(b, a % b) : a)
      const dd = g(Math.abs(p), q)
      p /= dd
      q /= dd
      const top = `${p < 0 ? '-' : ''}${Math.abs(p) === 1 ? '' : Math.abs(p)}\\pi`
      return q === 1 ? top : `\\tfrac{${top}}{${q}}`
    }
    return String(Number(v.toFixed(4)))
  }
  const c = compileFormula(greek(v), [])
  return c.ok ? c.tex : String(v)
}
