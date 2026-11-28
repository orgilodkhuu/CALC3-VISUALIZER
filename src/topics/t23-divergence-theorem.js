// Topic 23. The divergence theorem: ∭_R div F dV = ∯_S F · dA (S = the surface of R, outward).
// Region format: lib/triple.js (as in Topics 22 and 24).

const wedge = { order: ['z', 'y', 'x'], outer: [0, 4], middle: ['0', '5'], inner: ['x/2', '2'] }
const cyl3 = { order: ['z', 'y', 'x'], outer: [0, 10], middle: ['-3', '3'], inner: ['-sqrt(9 - y^2)', 'sqrt(9 - y^2)'] }
const box2 = { order: ['z', 'y', 'x'], outer: [0, 2], middle: ['0', '2'], inner: ['0', '2'] }
const F2 = ['x + y + z', 'x*y*z', 'z + 1']
const F3 = ['x', 'x*y', 'x*z']

export default {
  problems: [
    {
      id: 'boxes',
      title: 'Small boxes add up',
      scene: 'gauss',
      mode: 'cancel',
      pieces: 3,
      caption: 'Cut R into small boxes; each box’s flux out ≈ div F ΔV. A face shared by two boxes is out of one and into the other, so adding all the boxes leaves only the flux out through the surface S.',
      examples: [
        { name: 'F = (x, y, z), a 2 × 2 × 2 box', F: ['x', 'y', 'z'], bounds: box2 },
        { name: '#2: F = (x + y + z, xyz, z + 1), the wedge', F: F2, bounds: wedge, pieces: 4 },
        { name: '#3: F = (x, xy, xz), the cylinder', F: F3, bounds: cyl3, pieces: 4 },
        { name: 'F = (−y, x, 0): no divergence', F: ['-y', 'x', '0'], bounds: box2 },
      ],
    },
    {
      id: 'theorem',
      title: 'Both sides of the theorem',
      scene: 'gauss',
      mode: 'theorem',
      caption: 'Add up div F over the solid R, or add up the flow F · dA out through its surface S: the divergence theorem says you get the same number.',
      examples: [
        { name: '#2: F = (x + y + z, xyz, z + 1), the wedge', F: F2, bounds: wedge },
        { name: '#3: F = (x, xy, xz), the cylinder', F: F3, bounds: cyl3 },
        { name: 'Spreading out: F = (x, y, z), ball of radius 2', F: ['x', 'y', 'z'], bounds: { coords: 'sph', order: ['rho', 'phi', 'theta'], outer: [0, '2pi'], middle: ['0', 'pi'], inner: ['0', '2'] } },
        { name: 'Swirl: F = (−y, x, 0), a cylinder', F: ['-y', 'x', '0'], bounds: { coords: 'cyl', order: ['z', 'r', 'theta'], outer: [0, '2pi'], middle: ['0', '2'], inner: ['0', '3'] } },
        { name: 'Same everywhere: F = (0, 0, 1), a box', F: ['0', '0', '1'], bounds: box2 },
      ],
    },
  ],
}
