// Topic 1. Single-variable calculus review: functions, the derivative Δy/Δx, the integral Σ f(x_i) Δx, the FTC.
// Examples from the worksheet; #4's g is a stand-in traced from the picture (no formula on the worksheet).

const k5 = [[0, 100], [0.5, 60], [1, 40], [1.5, 25], [2, 15], [2.5, 10], [3, 6], [3.5, 5], [4, 5]]
const g4 = '(18/pi) * atan(1.5(x - 2))'

export default {
  problems: [
    {
      id: 'function',
      title: 'A function four ways',
      scene: 'graph',
      mode: 'function',
      caption: 'A function is a set of instructions. Here it is in words, as a formula, as a graph of the points (x, f(x)), and as a table.',
      examples: [
        { name: 'Example 1: f(x) = 2x³ + 1', f: '2x^3 + 1', steps: ['cube', 'multiply by 2', 'add 1'], x: [-5, 5], y: [-5, 5], point: 1 },
        { name: 'Example 2: g(x) = 2√(x + 1)', fName: 'g', f: '2sqrt(x + 1)', steps: ['add 1', 'square root', 'multiply by 2'], x: [-5, 5], y: [-5, 5], point: 3 },
      ],
    },
    {
      id: 'derivative',
      title: 'Derivative ≈ Δy/Δx',
      scene: 'graph',
      mode: 'derivative',
      caption: 'f′(a) = lim Δy/Δx: the slope of the line through (a, f(a)) and a nearby point, as Δx shrinks.',
      examples: [
        { name: '#6: f(x) = 5x² + 1 at 2', f: '5x^2 + 1', x: [0, 3.5], point: 2, dx: 0.5 },
        { name: '#8: g(x) = xˣ at 3', fName: 'g', f: 'x^x', x: [0.2, 4], point: 3, dx: 0.5 },
        { name: '#5: k(x) from the table, at 2', data: k5, x: [-0.2, 4.2], point: 2 },
        { name: '#4: g(x) from the graph, at 1', fName: 'g', f: g4, fTex: '\\text{(traced from the graph)}', x: [-10, 10], y: [-10, 10], point: 1, dx: 1 },
        { name: 'Example 1: f(x) = 2x³ + 1 at 1', f: '2x^3 + 1', x: [-2, 2.5], point: 1, dx: 0.5 },
      ],
    },
    {
      id: 'integral',
      title: 'Integral ≈ Σ f(xᵢ) Δx',
      scene: 'graph',
      mode: 'integral',
      n: 4,
      caption: 'Cut [a, b] into n pieces of width Δx; each adds f(xᵢ) Δx. As Δx → 0 the sum becomes ∫ f(x) dx.',
      examples: [
        { name: '#6c: ∫₁³ (5x² + 1) dx', f: '5x^2 + 1', x: [0, 3.5], ab: [1, 3] },
        { name: '#8c: ∫₁⁴ xˣ dx', fName: 'g', f: 'x^x', x: [0.5, 4.3], y: [-20, 280], ab: [1, 4] },
        { name: '#5c: ∫₁³ k(x) dx from the table', data: k5, x: [-0.2, 4.2], ab: [1, 3] },
        { name: '#4c: ∫₃⁶ g(x) dx from the graph', fName: 'g', f: g4, fTex: '\\text{(traced from the graph)}', x: [-10, 10], y: [-10, 10], ab: [3, 6] },
      ],
    },
    {
      id: 'ftc',
      title: 'FTC: ∫ g′ dx = g(b) − g(a)',
      scene: 'graph',
      mode: 'ftc',
      n: 4,
      caption: '∫ g′(x) dx ≈ Σ (Δyᵢ/Δx) Δx = Σ Δyᵢ: add up all the small rises and you get the total rise g(b) − g(a).',
      examples: [
        { name: '#6d: ∫₁³ f′(x) dx, f(x) = 5x² + 1', f: '5x^2 + 1', x: [0, 3.5], ab: [1, 3] },
        { name: '#8d: ∫₁⁴ g′(x) dx, g(x) = xˣ', fName: 'g', f: 'x^x', x: [0.5, 4.3], y: [-20, 280], ab: [1, 4] },
        { name: '#5d: ∫₁³ k′(x) dx from the table', data: k5, x: [-0.2, 4.2], ab: [1, 3] },
        { name: '#4d: ∫₃⁶ g′(x) dx from the graph', fName: 'g', f: g4, fTex: '\\text{(traced from the graph)}', x: [-10, 10], y: [-10, 10], ab: [3, 6] },
      ],
    },
  ],
}
