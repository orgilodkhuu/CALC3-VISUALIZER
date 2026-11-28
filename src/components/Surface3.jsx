import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { patchGrid, normalAt } from '../lib/surface.js'
import { norm, dot, sub, add, scale } from '../lib/vec3.js'

/** Drawing pieces for parametric surfaces and their small pieces (Topics 19, 20, 23). */

export const SC = {
  surface: '#4e79a7',
  edge: '#1f4e8c',
  u: '#e4572e',
  v: '#0f8b8d',
  dA: '#8e44ad',
  F: '#e4572e',
  plus: '#2a9d3c',
  minus: '#d62839',
  path: '#1f4e8c',
}

const WHITE = new THREE.Color('#f4f6f8')
const PLUS = new THREE.Color(SC.plus)
const MINUS = new THREE.Color(SC.minus)
const ZERO = new THREE.Color('#c3cad2')

/** Color for a signed value: gray near 0, deeper green (+) or red (−) as |v| grows toward max. */
export function signRGB(v, max) {
  if (!Number.isFinite(v)) return [ZERO.r, ZERO.g, ZERO.b]
  const a = max > 0 ? Math.min(1, Math.abs(v) / max) : 0
  if (a < 1e-6 || Math.abs(v) < 1e-12) return [ZERO.r, ZERO.g, ZERO.b]
  const c = WHITE.clone().lerp(v > 0 ? PLUS : MINUS, 0.35 + 0.65 * a)
  return [c.r, c.g, c.b]
}

/** Translucent smooth patches with their outlines. */
export function SmoothPatches({ patches, color = SC.surface, opacity = 0.22, N = 40, outline = true }) {
  const { mesh, lines } = useMemo(() => {
    const pos = []
    const idx = []
    const ln = []
    let base = 0
    for (const p of patches) {
      const { pts } = patchGrid(p, N)
      const at = (i, j) => (j * (N + 1) + i) * 3
      for (let k = 0; k < pts.length; k++) pos.push(pts[k])
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const k = base + j * (N + 1) + i
          idx.push(k, k + 1, k + N + 2, k, k + N + 2, k + N + 1)
        }
      base += (N + 1) * (N + 1)
      const seg = (i0, j0, i1, j1) => {
        const a = at(i0, j0)
        const b = at(i1, j1)
        ln.push(pts[a], pts[a + 1], pts[a + 2], pts[b], pts[b + 1], pts[b + 2])
      }
      for (let i = 0; i < N; i++) seg(i, 0, i + 1, 0), seg(i, N, i + 1, N), seg(0, i, 0, i + 1), seg(N, i, N, i + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    const l = new THREE.BufferGeometry()
    l.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3))
    return { mesh: g, lines: l }
  }, [patches, N])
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
      {outline && (
        <lineSegments geometry={lines}>
          <lineBasicMaterial color={SC.edge} transparent opacity={0.6} />
        </lineSegments>
      )}
    </group>
  )
}

/** The grid lines s = s_i and t = t_j of n × m pieces on each patch. */
export function GridLines({ patches, n, m = n, color = '#5a6b80', opacity = 0.75, samples = 40 }) {
  const geo = useMemo(() => {
    const ln = []
    for (const p of patches) {
      const line = (f) => {
        let prev = f(0)
        for (let k = 1; k <= samples; k++) {
          const q = f(k / samples)
          if (prev.every(Number.isFinite) && q.every(Number.isFinite)) ln.push(...prev, ...q)
          prev = q
        }
      }
      for (let i = 0; i <= n; i++) {
        const s = p.s0 + ((p.s1 - p.s0) * i) / n
        line((u) => p.r(s, p.t0 + (p.t1 - p.t0) * u))
      }
      for (let j = 0; j <= m; j++) {
        const t = p.t0 + ((p.t1 - p.t0) * j) / m
        line((u) => p.r(p.s0 + (p.s1 - p.s0) * u, t))
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3))
    return g
  }, [patches, n, m, samples])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineSegments>
  )
}

/**
 * Flat quads (4 corners each) with one color per quad, plus optional outlines. `shrink` (0..1) pulls
 * each quad toward its center (to show the pieces as separate tiles).
 */
export function ColoredQuads({ quads, colors, opacity = 0.85, edges = true, edgeColor = '#33404d', shrink = 0 }) {
  const { mesh, lines } = useMemo(() => {
    const pos = []
    const col = []
    const idx = []
    const ln = []
    quads.forEach((q, k) => {
      const c = q.reduce((a, p) => add(a, scale(p, 0.25)), [0, 0, 0])
      const pts = q.map((p) => add(c, scale(sub(p, c), 1 - shrink)))
      if (!pts.every((p) => p.every(Number.isFinite))) return
      const base = pos.length / 3
      for (const p of pts) {
        pos.push(...p)
        col.push(...colors[k])
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
      for (let e = 0; e < 4; e++) ln.push(...pts[e], ...pts[(e + 1) % 4])
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    const l = new THREE.BufferGeometry()
    l.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3))
    return { mesh: g, lines: l }
  }, [quads, colors, shrink])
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
        <meshBasicMaterial vertexColors transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {edges && (
        <lineSegments geometry={lines}>
          <lineBasicMaterial color={edgeColor} transparent opacity={0.55} />
        </lineSegments>
      )}
    </group>
  )
}

/**
 * Curved tiles on the surface: each { p (patch), s0, s1, t0, t1, color }, drawn on a k × k sub-grid so
 * it follows the surface.
 */
export function PieceTiles({ tiles, opacity = 0.6, k = 4 }) {
  const mesh = useMemo(() => {
    const pos = []
    const col = []
    const idx = []
    for (const T of tiles) {
      const base = pos.length / 3
      for (let j = 0; j <= k; j++)
        for (let i = 0; i <= k; i++) {
          const q = T.p.r(T.s0 + ((T.s1 - T.s0) * i) / k, T.t0 + ((T.t1 - T.t0) * j) / k)
          pos.push(...q.map((c) => (Number.isFinite(c) ? c : 0)))
          col.push(...T.color)
        }
      for (let j = 0; j < k; j++)
        for (let i = 0; i < k; i++) {
          const q = base + j * (k + 1) + i
          idx.push(q, q + 1, q + k + 2, q, q + k + 2, q + k + 1)
        }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    return g
  }, [tiles, k])
  useEffect(() => () => mesh.dispose(), [mesh])
  return (
    <mesh geometry={mesh}>
      <meshBasicMaterial vertexColors transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

/** Closed polylines (each a list of points; the last joins the first). */
export function LoopLines({ loops, color = '#33404d', opacity = 0.8 }) {
  const geo = useMemo(() => {
    const ln = []
    for (const L of loops)
      for (let e = 0; e < L.length; e++) {
        const a = L[e]
        const b = L[(e + 1) % L.length]
        if (a.every(Number.isFinite) && b.every(Number.isFinite)) ln.push(...a, ...b)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3))
    return g
  }, [loops])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineSegments>
  )
}

/** Random points on the patches, spread by area: [{ p, n (unit normal, the dA side) }]. */
export function sampleOnSurface(patches, count) {
  const cells = []
  let total = 0
  const N = 12
  patches.forEach((p) => {
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const s = p.s0 + ((p.s1 - p.s0) * (i + 0.5)) / N
        const t = p.t0 + ((p.t1 - p.t0) * (j + 0.5)) / N
        const a = norm(normalAt(p, s, t)) * ((p.s1 - p.s0) / N) * ((p.t1 - p.t0) / N)
        if (!(a > 0)) continue
        total += a
        cells.push({ p, i, j, cum: total })
      }
  })
  const out = []
  if (!cells.length) return out
  for (let k = 0; k < count; k++) {
    const x = Math.random() * total
    let lo = 0
    let hi = cells.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cells[mid].cum < x) lo = mid + 1
      else hi = mid
    }
    const c = cells[lo]
    const p = c.p
    const s = p.s0 + ((p.s1 - p.s0) * (c.i + Math.random())) / N
    const t = p.t0 + ((p.t1 - p.t0) * (c.j + Math.random())) / N
    const q = p.r(s, t)
    const n = normalAt(p, s, t)
    const L = norm(n)
    if (q.every(Number.isFinite) && L > 0) out.push({ p: q, n: scale(n, 1 / L) })
  }
  return out
}

/**
 * "Show the flow" through a surface: dye starts on the surface and F carries it for `cycle` seconds,
 * again and again. Dots that end up on the dA side are green, the other side red, so you see the
 * fluid cross the surface (positive flux = green side).
 */
export function FlowThrough({ F, patches, size, n = 500, cycle = 3, dot: dotSize }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
    return g
  }, [n])
  useEffect(() => () => geo.dispose(), [geo])
  const seeds = useRef([])
  const t = useRef(cycle)
  const mat = useRef()
  // Speed: the fastest F on the surface moves 0.25 × size per cycle.
  const k = useMemo(() => {
    let m = 0
    for (const s of sampleOnSurface(patches, 200)) {
      const v = F(...s.p)
      if (v.every(Number.isFinite)) m = Math.max(m, norm(v))
    }
    return m > 0 ? (0.25 * size) / (cycle * m) : 0
  }, [F, patches, size, cycle])
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const pos = geo.attributes.position.array
    const col = geo.attributes.color.array
    t.current += dt
    if (t.current >= cycle) {
      t.current = 0
      seeds.current = sampleOnSurface(patches, n)
      seeds.current.forEach((s, i) => {
        pos.set(s.p, 3 * i)
        col.set([0.55, 0.6, 0.66], 3 * i)
      })
      for (let i = seeds.current.length; i < n; i++) pos.set([NaN, NaN, NaN], 3 * i)
    } else {
      seeds.current.forEach((s, i) => {
        const p = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]
        const v1 = F(...p)
        const mid = p.map((c, a) => c + 0.5 * k * dt * v1[a])
        const v2 = F(...mid)
        if (!v2.every(Number.isFinite)) return
        const q = p.map((c, a) => c + k * dt * v2[a])
        pos.set(q, 3 * i)
        const side = dot(sub(q, s.p), s.n)
        col.set(side > 1e-9 ? [PLUS.r, PLUS.g, PLUS.b] : side < -1e-9 ? [MINUS.r, MINUS.g, MINUS.b] : [0.55, 0.6, 0.66], 3 * i)
      })
    }
    geo.attributes.position.needsUpdate = true
    geo.attributes.color.needsUpdate = true
    if (mat.current) mat.current.opacity = 1 - 0.5 * (t.current / cycle)
  })
  return (
    <points geometry={geo}>
      <pointsMaterial ref={mat} vertexColors size={dotSize ?? size * 0.018} sizeAttenuation transparent depthWrite={false} />
    </points>
  )
}

/**
 * Dots walking around many small loops at once (each loop: a list of corners, in walking order).
 * Where two loops share an edge, their dots pass each other going opposite ways.
 */
export function LoopWalkers({ loops, size, color = '#1f4e8c', perLoop = 2, speed = 0.25 }) {
  const n = loops.length * perLoop
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(Math.max(1, n) * 3), 3))
    return g
  }, [n])
  useEffect(() => () => geo.dispose(), [geo])
  const phase = useRef(0)
  useFrame((_, dt) => {
    phase.current = (phase.current + Math.min(dt, 0.05) * speed) % 1
    const pos = geo.attributes.position.array
    loops.forEach((L, li) => {
      const m = L.length
      for (let w = 0; w < perLoop; w++) {
        const u = ((phase.current + w / perLoop) % 1) * m
        const e = Math.floor(u)
        const f = u - e
        const a = L[e % m]
        const b = L[(e + 1) % m]
        pos.set([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], 3 * (li * perLoop + w))
      }
    })
    geo.attributes.position.needsUpdate = true
  })
  return (
    <points geometry={geo}>
      <pointsMaterial color={color} size={size} sizeAttenuation depthWrite={false} />
    </points>
  )
}

/** Plot box around xyz ranges, padded, with room for the axes' origin. */
export function boxAround(bb, keepOrigin = true) {
  const r = (a) => {
    let lo = keepOrigin ? Math.min(a[0], 0) : a[0]
    let hi = keepOrigin ? Math.max(a[1], 0) : a[1]
    if (!(hi - lo > 1e-9)) (lo -= 1), (hi += 1)
    return [lo, hi]
  }
  const x = r(bb.x)
  const y = r(bb.y)
  const z = r(bb.z)
  const pad = 0.1 * Math.max(x[1] - x[0], y[1] - y[0], z[1] - z[0])
  return { x: [x[0] - pad, x[1] + pad], y: [y[0] - pad, y[1] + pad], z: [z[0] - pad * 0.6, z[1] + pad * 0.6] }
}
