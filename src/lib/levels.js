/**
 * Level surfaces f(x, y, z) = c (Topic 11), by marching tetrahedra on a grid:
 * sample f once on an (N+1)³ grid, then for any c cut each grid cube into 6 tetrahedra and
 * draw the piece of f = c inside each one (1 or 2 triangles).
 */

/** Sample f on the box → { V: Float64Array, N, box }. Undefined values (NaN) leave holes. */
export function sampleGrid(f, box, N = 40) {
  const V = new Float64Array((N + 1) ** 3)
  const [x0, x1] = box.x
  const [y0, y1] = box.y
  const [z0, z1] = box.z
  let k = 0
  for (let c = 0; c <= N; c++)
    for (let b = 0; b <= N; b++)
      for (let a = 0; a <= N; a++) {
        const v = f(x0 + ((x1 - x0) * a) / N, y0 + ((y1 - y0) * b) / N, z0 + ((z1 - z0) * c) / N)
        V[k++] = Number.isFinite(v) ? v : NaN
      }
  return { V, N, box }
}

/** Values between the 2nd and 98th percentile (a slider range that ignores spikes). */
export function valueRange(grid) {
  const vals = []
  for (let i = 0; i < grid.V.length; i += 7) if (Number.isFinite(grid.V[i])) vals.push(grid.V[i])
  if (!vals.length) return [0, 1]
  vals.sort((a, b) => a - b)
  const lo = vals[Math.floor(vals.length * 0.02)]
  const hi = vals[Math.ceil(vals.length * 0.98) - 1]
  return hi - lo > 1e-9 ? [lo, hi] : [lo - 1, hi + 1]
}

// Cube corners (a, b, c offsets) and the 6 tetrahedra around the diagonal 0–6.
const CORNERS = [
  [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
  [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
]
const TETS = [
  [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6],
  [0, 7, 4, 6], [0, 4, 5, 6], [0, 5, 1, 6],
]

/** Triangles of f = c as a flat Float32Array of xyz (3 vertices per triangle). */
export function levelSurface(grid, c) {
  const { V, N, box } = grid
  const sx = (box.x[1] - box.x[0]) / N
  const sy = (box.y[1] - box.y[0]) / N
  const sz = (box.z[1] - box.z[0]) / N
  const M = N + 1
  const out = []
  const p = new Array(8)
  const v = new Float64Array(8)
  for (let k = 0; k < N; k++)
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let below = 0
        let bad = false
        for (let q = 0; q < 8; q++) {
          const [a, b, cc] = CORNERS[q]
          const val = V[(k + cc) * M * M + (j + b) * M + (i + a)]
          if (Number.isNaN(val)) bad = true
          v[q] = val - c
          if (v[q] < 0) below++
        }
        if (bad || below === 0 || below === 8) continue
        for (let q = 0; q < 8; q++) {
          const [a, b, cc] = CORNERS[q]
          p[q] = [box.x[0] + (i + a) * sx, box.y[0] + (j + b) * sy, box.z[0] + (k + cc) * sz]
        }
        for (const t of TETS) tet(t, v, p, out)
      }
  return new Float32Array(out)
}

function cut(v, p, a, b) {
  const t = v[a] / (v[a] - v[b])
  return [p[a][0] + (p[b][0] - p[a][0]) * t, p[a][1] + (p[b][1] - p[a][1]) * t, p[a][2] + (p[b][2] - p[a][2]) * t]
}

function tet(t, v, p, out) {
  const ins = []
  const outs = []
  for (const q of t) (v[q] < 0 ? ins : outs).push(q)
  if (ins.length === 0 || ins.length === 4) return
  if (ins.length === 1 || ins.length === 3) {
    const [s, o] = ins.length === 1 ? [ins[0], outs] : [outs[0], ins]
    out.push(...cut(v, p, s, o[0]), ...cut(v, p, s, o[1]), ...cut(v, p, s, o[2]))
    return
  }
  // two in, two out: a quad
  const [a, b] = ins
  const [c, d] = outs
  const p1 = cut(v, p, a, c)
  const p2 = cut(v, p, a, d)
  const p3 = cut(v, p, b, d)
  const p4 = cut(v, p, b, c)
  out.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4)
}
