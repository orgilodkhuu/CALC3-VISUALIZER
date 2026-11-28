// Topic 20. Stokes' theorem: ∬_S curl F · dA = ∮_C F · dr (C = the edge of S, right-hand rule).

const cyl5 = [
  { name: 'Side', r: ['5cos(s)', '5sin(s)', 't'], s: [0, '2pi'], t: [0, 2] },
  { name: 'Top', r: ['t*cos(s)', 't*sin(s)', '2'], s: [0, '2pi'], t: [0, 5], flip: true },
]

export default {
  problems: [
    {
      id: 'loop',
      title: 'A small loop: ∮ ≈ curl F · ΔA',
      scene: 'field3',
      mode: 'loop',
      F: ['z^2', 'x*y', '2x + y'],
      point: [3, 4, 5],
      caption: 'Walk around a small square perpendicular to a. ∮ F · dr ÷ ΔA is the 2D curl around a, which is curl F · a/‖a‖. So around a small piece, ∮ F · dr ≈ curl F · ΔA.',
      examples: [
        { name: '#2c: around v₁ = (1, 8, 4)', axis: [1, 8, 4], size: 0.8 },
        { name: '#2c, #2d: around (0, 0, 1), side 0.1', axis: [0, 0, 1], size: 0.1 },
        { name: '#2c: around v₃ = (0, 0, −1)', axis: [0, 0, -1], size: 0.8 },
        { name: '#2c: around v₄ = (0, 2, 0)', axis: [0, 2, 0], size: 0.8 },
        { name: '#2c, #2d: around (2, 1, 2), side 0.1', axis: [2, 1, 2], size: 0.1 },
      ],
    },
    {
      id: 'stokes',
      title: 'Small loops add up',
      scene: 'surf',
      mode: 'stokes',
      pieces: 3,
      caption: 'Cut S into small pieces, each with its own loop (≈ curl F · ΔA). Inside edges are walked both ways and cancel, so ∬ curl F · dA = ∮ F · dr around the edge C.',
      examples: [
        { name: '#4: F = (−y, x² − z, y²), the slanted rectangle', F: ['-y', 'x^2 - z', 'y^2'], surface: [{ r: ['2 - 2t', '3s', '5t'], s: [0, 1], t: [0, 1] }] },
        { name: '#5: F = (2yz, 0, xy), cylinder side and top', F: ['2y*z', '0', 'x*y'], surface: cyl5, pieces: 4 },
        { name: '#5 with the flat bottom: same edge C', F: ['2y*z', '0', 'x*y'], surface: [{ r: ['t*cos(s)', 't*sin(s)', '0'], s: [0, '2pi'], t: [0, 5], flip: true }] },
        { name: 'F = (−y, x, 0): half sphere', F: ['-y', 'x', '0'], surface: [{ r: ['2sin(s)*cos(t)', '2sin(s)*sin(t)', '2cos(s)'], s: [0, 'pi/2'], t: [0, '2pi'] }], pieces: 4 },
        { name: 'F = (−y, x, 0): flat disk, same edge', F: ['-y', 'x', '0'], surface: [{ r: ['s*cos(t)', 's*sin(t)', '0'], s: [0, 2], t: [0, '2pi'] }], pieces: 4 },
      ],
    },
  ],
}
