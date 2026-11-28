// Topic 11. Functions f: R³ → R: level surfaces f(x, y, z) = c, and the gradient in 3D.
// Examples from the worksheet (problem numbers in the names).

const B = (L) => ({ x: [-L, L], y: [-L, L], z: [-L, L] })

export default {
  problems: [
    {
      id: 'level',
      title: 'Level surfaces',
      scene: 'level',
      mode: 'level',
      caption:
        'With x, y and z all used for the input, there is no direction left for the output. So we draw the inputs that give one output c: the level surface f(x, y, z) = c.',
      examples: [
        { name: '#1b: x² + y² + z²', f: 'x^2 + y^2 + z^2', box: B(12), c: 100 },
        { name: 'Linear: 2x + y + 3z', f: '2x + y + 3z', box: B(4), c: 6 },
        { name: '#5: xz + y²', f: 'x*z + y^2', box: B(4), c: 4 },
        { name: 'x² + y² − z²', f: 'x^2 + y^2 - z^2', box: B(4), c: 1 },
        { name: 'x² + y² (no z)', f: 'x^2 + y^2', box: B(4), c: 4 },
      ],
    },
    {
      id: 'gradient',
      title: 'Gradient in 3D',
      scene: 'level',
      mode: 'gradient',
      caption:
        '∇f points the way f increases fastest, at right angles to the level surface through the point. Its length is that fastest rate.',
      examples: [
        { name: '#6a: xz + y² at (2, −1, 0)', f: 'x*z + y^2', box: B(4), point: [2, -1, 0] },
        { name: '#5b: xz + y² at (3, 2, 1), v = (2, 3, 6)', f: 'x*z + y^2', box: B(4), point: [3, 2, 1], v: [2, 3, 6], showDir: true },
        { name: '#1b: x² + y² + z² at (6, 0, 8)', f: 'x^2 + y^2 + z^2', box: B(12), point: [6, 0, 8] },
        {
          name: '#7: lake temperature near (5, 10, 2) (stand-in formula)',
          f: '15 - (x - 5) + 2(y - 10) + 3(z - 2) + (z - 2)^2 / 2',
          box: { x: [1, 9], y: [6, 14], z: [-2, 6] },
          point: [5, 10, 2],
          v: [-1, 1, 0],
        },
      ],
    },
  ],
}
