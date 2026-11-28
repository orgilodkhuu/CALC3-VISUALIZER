// Topic 25. Continuity and differentiability: the assumptions behind the theorems.
// #2's graph has no formula on the worksheet: the piecewise f below is traced from the picture.

const f2 =
  '(x == -8) ? 3 : (x < -6) ? -x - 3 : (x < -1.25) ? 3 + 0.3/(x + 1.25) + 0.3/4.75 : (x <= 1) ? 2 + 0.8/(x + 1.25) - 0.8/2.25 : ' +
  '(x < 2) ? 2 + sqrt(x - 1) : (x < 6) ? 2 + 2*(exp(-2*(x - 2)) - exp(-8))/(1 - exp(-8)) : 2 - 4*abs(sin(pi*(x - 6)/2))'

export default {
  problems: [
    {
      id: 'ftc-fails',
      title: 'When the FTC fails',
      scene: 'graph',
      mode: 'integral',
      n: 9,
      maxN: 201,
      caption: 'The FTC needs f continuous on [a, b]. For 1/x² on [−1, 1] it gives −2, but 1/x² > 0 there: the area grows without bound because of x = 0.',
      examples: [
        { name: '#1: ∫₋₁¹ 1/x² dx', f: '1/x^2', F: '-1/x', x: [-1.5, 1.5], y: [-3, 40], ab: [-1, 1] },
        { name: '1/x² on [1, 3]: continuous, the FTC works', f: '1/x^2', F: '-1/x', x: [0, 3.5], y: [-0.3, 2], ab: [1, 3] },
      ],
    },
    {
      id: 'graph',
      title: 'Continuous? Differentiable?',
      scene: 'graph',
      mode: 'continuity',
      caption: 'Continuous at a: the limits from both sides equal f(a). Differentiable: the slopes from both sides agree, so zooming in shows a straight line.',
      examples: [
        { name: '#2: the graph on the worksheet (traced)', f: f2, fTex: '\\text{(traced from the graph)}', x: [-10, 10], y: [-10, 10], point: -6, marks: { filled: [[-8, 3], [-6, 3], [1, 2], [2, 4]], open: [[-8, 5], [2, 3]] } },
        { name: '|x|: a corner at 0', f: 'abs(x)', x: [-3, 3], y: [-1, 3], point: 0 },
        { name: '∛x: a vertical tangent at 0', f: 'cbrt(x)', x: [-3, 3], y: [-2, 2], point: 0 },
        { name: '1/x²: blows up at 0', f: '1/x^2', x: [-3, 3], y: [-1, 10], point: 0 },
        { name: 'x²: smooth everywhere', f: 'x^2', x: [-3, 3], y: [-1, 5], point: 1 },
      ],
    },
    {
      id: 'paths',
      title: 'Limits along paths',
      scene: 'limits',
      caption: 'Walk into (0, 0) along different paths. If two paths give different limits, or a limit is not f(0, 0), f is not continuous there.',
      examples: [
        { name: '#3: f = xy/(x² + y²)', f: 'x*y/(x^2 + y^2)', at0: 0, path: 'line', m: 1, z: [-0.8, 0.8] },
        { name: '#4: f = x²y/(x⁴ + y²)', f: 'x^2*y/(x^4 + y^2)', at0: 0, path: 'parabola', k: 1, z: [-0.8, 0.8] },
        { name: '#5: f = √(x² + y²)', f: 'sqrt(x^2 + y^2)', at0: 0, path: 'line', m: 1, z: [-0.2, 1.5] },
        { name: '#7a: f = 1/(x² + y²)', f: '1/(x^2 + y^2)', at0: NaN, path: 'line', m: 1, z: [0, 10] },
      ],
    },
    {
      id: 'green',
      title: 'Breaking Green’s theorem?',
      scene: 'green',
      mode: 'green',
      caption: 'Green’s theorem needs F continuous on all of R (no holes, no jumps). Calming down near C does not cheat it: a ring of opposite curl appears.',
      examples: [
        {
          name: '#6: twisty inside, F = (−y, x)/(x² + y²)',
          F: ['-y/(x^2 + y^2)', 'x/(x^2 + y^2)'],
          region: { type: 'circle', c: [0, 0], r: 3 },
          regionText: 'F is not defined at (0, 0), which is inside C: the theorem does not apply.',
          x: [-3.5, 3.5],
          y: [-3.5, 3.5],
          grid: 0.5,
        },
        {
          name: '#6: twisty inside, F = 0 on C',
          F: ['-y*(9 - x^2 - y^2)', 'x*(9 - x^2 - y^2)'],
          region: { type: 'circle', c: [0, 0], r: 3 },
          regionText: 'F is continuous and 0 on C, so ∮ = 0. The curl > 0 inside is canceled by curl < 0 near C.',
          x: [-3.5, 3.5],
          y: [-3.5, 3.5],
          grid: 0.5,
        },
      ],
    },
  ],
}
