// Topic 22. Triple integrals ∭_R f dV. Examples from the worksheet (problem numbers in the names).
// Bounds format: lib/triple.js (order lists the variables as written: dz dy dx → ['z', 'y', 'x']).

const ex = {
  a5: { name: '#5: ∫₀³ ∫₀² ∫₀¹ (x + y + z) dx dy dz', f: 'x + y + z', bounds: { order: ['x', 'y', 'z'], outer: [0, 3], middle: ['0', '2'], inner: ['0', '1'] } },
  c5: { name: '#5: ∫₀¹⁰ ∫₀ˣ ∫₋ₓʸ xyz dz dy dx', f: 'x*y*z', bounds: { order: ['z', 'y', 'x'], outer: [0, 10], middle: ['0', 'x'], inner: ['-x', 'y'] } },
  a6: { name: '#6: ∫₀¹ ∫₂³ ∫₄⁵ (x² + y² + z²) dx dy dz', f: 'x^2 + y^2 + z^2', bounds: { order: ['x', 'y', 'z'], outer: [0, 1], middle: ['2', '3'], inner: ['4', '5'] } },
  b6: {
    name: '#6: z from x² + y² to 5, over the disk of radius 5',
    f: 'z',
    bounds: { order: ['z', 'y', 'x'], outer: [-5, 5], middle: ['-sqrt(25 - x^2)', 'sqrt(25 - x^2)'], inner: ['x^2 + y^2', '5'] },
  },
  c6: { name: '#6: ∫₀² ∫₀^(6−3x) ∫₀^(12−6x−2y) 1 dz dy dx', f: '1', bounds: { order: ['z', 'y', 'x'], outer: [0, 2], middle: ['0', '6 - 3x'], inner: ['0', '12 - 6x - 2y'] } },
}

export default {
  problems: [
    {
      id: 'regions',
      title: 'Regions from the bounds',
      scene: 'solid',
      mode: 'region',
      caption:
        'The outer limits are numbers. Fix the outer variable: the slice is a flat region. Fix the middle variable too: the inner variable runs along a stick, from its lower limit to its upper limit.',
      examples: [ex.a6, ex.c6, ex.b6, ex.a5, ex.c5],
    },
    {
      id: 'boxes',
      title: 'Small boxes ΔV',
      scene: 'solid',
      mode: 'pieces',
      pieces: 6,
      caption: 'Cut R into small boxes Δx × Δy × Δz. Each box adds f (at its center) × its volume. More boxes get closer to ∭ f dV.',
      examples: [ex.a5, ex.c5, ex.a6, ex.c6],
    },
  ],
}
