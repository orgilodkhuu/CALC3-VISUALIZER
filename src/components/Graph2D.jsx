import { useEffect, useRef, useState } from 'react'
import { ticks, tickStep } from '../lib/view.js'

const M = { l: 58, r: 18, t: 16, b: 38 }

/**
 * Graph y = f(x) that fills its container, with separate x and y scales (unlike Plane2D, which is 1:1).
 * children(s) draws in data coords via s.x(v), s.y(v); s.xr, s.yr are the ranges, s.clip the plot area.
 */
export default function Graph2D({ xr, yr, children, xLabel = 'x', yLabel = 'y' }) {
  const box = useRef(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const { w, h } = size
  const iw = w - M.l - M.r
  const ih = h - M.t - M.b
  const ok = iw > 20 && ih > 20 && xr[1] > xr[0] && yr[1] > yr[0]
  const s = ok
    ? {
        x: (v) => M.l + ((v - xr[0]) / (xr[1] - xr[0])) * iw,
        y: (v) => M.t + (1 - (v - yr[0]) / (yr[1] - yr[0])) * ih,
        xr,
        yr,
        unitX: iw / (xr[1] - xr[0]),
        unitY: ih / (yr[1] - yr[0]),
        clip: 'url(#graph2d-clip)',
      }
    : null
  const xt = ok ? ticks(xr[0], xr[1], tickStep(xr[1] - xr[0], Math.max(4, Math.round(iw / 90)))) : []
  const yt = ok ? ticks(yr[0], yr[1], tickStep(yr[1] - yr[0], Math.max(4, Math.round(ih / 60)))) : []
  const x0 = Math.min(Math.max(0, xr[0]), xr[1])
  const y0 = Math.min(Math.max(0, yr[0]), yr[1])
  return (
    <div className="graph2d" ref={box}>
      {s && (
        <svg width={w} height={h} role="img">
          <defs>
            <clipPath id="graph2d-clip">
              <rect x={M.l} y={M.t} width={iw} height={ih} />
            </clipPath>
          </defs>
          {xt.map((v) => (
            <line key={`gx${v}`} x1={s.x(v)} x2={s.x(v)} y1={M.t} y2={M.t + ih} stroke="#e3e7ec" />
          ))}
          {yt.map((v) => (
            <line key={`gy${v}`} y1={s.y(v)} y2={s.y(v)} x1={M.l} x2={M.l + iw} stroke="#e3e7ec" />
          ))}
          <line x1={s.x(x0)} x2={s.x(x0)} y1={M.t} y2={M.t + ih} stroke="#59636e" strokeWidth="1.6" />
          <line y1={s.y(y0)} y2={s.y(y0)} x1={M.l} x2={M.l + iw} stroke="#59636e" strokeWidth="1.6" />
          {xt.map((v) => (
            <text key={`tx${v}`} x={s.x(v)} y={M.t + ih + 22} textAnchor="middle" className="plane-tick">
              {v}
            </text>
          ))}
          {yt.map((v) => (
            <text key={`ty${v}`} x={M.l - 8} y={s.y(v) + 5} textAnchor="end" className="plane-tick">
              {v}
            </text>
          ))}
          <text x={M.l + iw - 4} y={s.y(y0) - 8} textAnchor="end" className="plane-axis">
            {xLabel}
          </text>
          <text x={s.x(x0) + 10} y={M.t + 18} className="plane-axis">
            {yLabel}
          </text>
          <g clipPath={s.clip}>{children?.(s)}</g>
        </svg>
      )}
    </div>
  )
}

/** SVG path d for y = f(x) on [a, b]; breaks where f is undefined or jumps off the plot. */
export function curveD(f, a, b, s, n = 600) {
  let d = ''
  let pen = false
  let prev = null
  const span = s.yr[1] - s.yr[0]
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n
    const y = f(x)
    if (!Number.isFinite(y) || y > s.yr[1] + span * 3 || y < s.yr[0] - span * 3) {
      pen = false
      prev = null
      continue
    }
    if (prev !== null && Math.abs(y - prev) > span * 0.6) pen = false
    d += `${pen ? 'L' : 'M'}${s.x(x).toFixed(1)},${s.y(y).toFixed(1)}`
    pen = true
    prev = y
  }
  return d
}
