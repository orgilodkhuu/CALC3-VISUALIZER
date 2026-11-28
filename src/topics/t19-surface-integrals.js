// Topic 19. Surface integrals (flux) ∬_S F · dA over a parametric surface r(s, t). Examples from the worksheet.
// Surface format: lib/surface.js. `flip: true` uses ΔA = v × u (the other side), as the problem's orientation asks.

const s2 = [{ r: ['s + 1', 't', 's^2 + t^2'], s: [0, 1], t: [-1, 1] }]
const s3a = [{ r: ['3t', '3s + 4t', '1 + s + 4t'], s: [0, 1], t: [0, 1] }]
const s3b = [{ r: ['5cos(s)', '5sin(s)', 't'], s: [0, '2pi'], t: [0, 2] }]
const s4 = [{ r: ['s', 's + t', 's*t'], s: [1, 10], t: [1, 10] }]
const s5 = [{ r: ['s', 'cos(t)', 'sin(t)'], s: [0, 1], t: [0, 'pi'], flip: true }]
const F6 = ['x + y + z', 'y + z', 'z']

export default {
  problems: [
    {
      id: 'pieces',
      title: 'Small pieces ΔA',
      scene: 'surf',
      mode: 'pieces',
      pieces: 6,
      caption: 'Cut S along the grid lines s = sᵢ and t = tⱼ. Each piece is close to the parallelogram of u = Δₛr and v = Δₜr, so ΔA = u × v: perpendicular to S, and its length is the area.',
      examples: [
        { name: '#2: r(s, t) = (s + 1, t, s² + t²)', surface: s2 },
        { name: '#3a: the plane through (0, 0, 1), (0, 3, 2), (3, 4, 5)', surface: s3a, pieces: 4 },
        { name: '#3b: side of a cylinder, radius 5, height 2', surface: s3b, pieces: 8 },
        { name: '#4: r(s, t) = (s, s + t, st)', surface: s4 },
        { name: '#5: r(s, t) = (s, cos t, sin t)', surface: s5 },
      ],
    },
    {
      id: 'flux',
      title: 'Flux Σ F · ΔA',
      scene: 'surf',
      mode: 'flux',
      pieces: 6,
      caption: 'Each piece adds F · ΔA: how much F flows through it, in the direction of ΔA. Smaller pieces: Σ F · ΔA gets close to ∬ F · dA, the flux through S.',
      examples: [
        { name: '#2: F = (x + y, y + z, 2z), upward', F: ['x + y', 'y + z', '2z'], surface: s2 },
        { name: '#4: F = (0, 1, y), upward', F: ['0', '1', 'y'], surface: s4 },
        { name: '#5: F = (x², xy, xz), outward (as pictured)', F: ['x^2', 'x*y', 'x*z'], surface: s5 },
        { name: '#6a: square at y = 3, away from the origin', F: F6, surface: [{ r: ['s', '3', 't'], s: [-1, 1], t: [-1, 1], flip: true }], pieces: 4 },
        { name: '#6b: disk at z = 10, downward', F: F6, surface: [{ r: ['s*cos(t)', 's*sin(t)', '10'], s: [0, 3], t: [0, '2pi'], flip: true }] },
        { name: '#6c: triangle at x = 3, away from the origin', F: F6, surface: [{ r: ['3', '2s', 't*(1 - s)'], s: [0, 1], t: [0, 1] }], pieces: 4 },
      ],
    },
  ],
}
