// Topic 24. Cylindrical (r, θ, z) and spherical (ρ, θ, φ) coordinates; dV = r dr dθ dz = ρ² sin φ dρ dθ dφ.
// Examples from the worksheet (problem numbers in the names). Bounds format: lib/triple.js.

const PI = Math.PI

export default {
  problems: [
    {
      id: 'coords',
      title: 'Cylindrical and spherical',
      scene: 'solid',
      mode: 'coords',
      caption:
        'Cylindrical: polar (r, θ) on the floor, plus the height z. Spherical: ρ is the distance from the origin, θ is the same angle, and φ is the angle down from the z-axis.',
      examples: [
        { name: 'Cylindrical: (r, θ, z) = (4, π/3, 3)', system: 'cyl', point: [4, PI / 3, 3] },
        { name: 'Cylindrical: (r, θ, z) = (3, 5π/4, −2)', system: 'cyl', point: [3, (5 * PI) / 4, -2] },
        { name: 'Spherical: (ρ, θ, φ) = (5, π/4, π/3)', system: 'sph', point: [5, PI / 4, PI / 3] },
        { name: 'Spherical: (ρ, θ, φ) = (4, 3π/2, 2π/3)', system: 'sph', point: [4, (3 * PI) / 2, (2 * PI) / 3] },
      ],
    },
    {
      id: 'dv',
      title: 'Small pieces dV',
      scene: 'solid',
      mode: 'piece',
      caption:
        'Cylindrical and spherical pieces are curved, with edges Δr, rΔθ, Δz (or Δρ, ρΔφ, ρ sin φ Δθ). So ΔV ≈ r Δr Δθ Δz (or ρ² sin φ Δρ Δθ Δφ), not just the product of the Δs.',
      examples: [
        { name: 'Cylindrical piece far from the z-axis', system: 'cyl', corner: [4, PI / 6, 1], size: 1 },
        { name: 'Cylindrical piece near the z-axis', system: 'cyl', corner: [0.4, PI / 6, 1], size: 1 },
        { name: 'Spherical piece near the z-axis', system: 'sph', corner: [3, PI / 6, 0.15], size: 1 },
        { name: 'Spherical piece near the xy-plane', system: 'sph', corner: [3, PI / 6, (3 * PI) / 8], size: 1 },
        { name: 'Rectangular box', system: 'rect', corner: [1, 1, 1], size: 1 },
      ],
    },
    {
      id: 'regions',
      title: 'Regions from the bounds',
      scene: 'solid',
      mode: 'region',
      pieceToggle: true,
      pieces: 8,
      systems: ['cyl', 'sph', 'rect'],
      caption:
        'Round solids have simple bounds in cylindrical or spherical coordinates. Move the slice and the stick to read the bounds; turn on Small pieces to add up f dV.',
      examples: [
        { name: '#3: ∫₀¹ ∫₁² ∫_π^(2π) 3r dθ dr dz', f: '3', bounds: { coords: 'cyl', order: ['theta', 'r', 'z'], outer: [0, 1], middle: ['1', '2'], inner: ['pi', '2pi'] } },
        { name: '#3: ∫₀^(π/6) ∫₀⁶ ∫₀^(2π) ρ² sin φ dθ dρ dφ', f: '1', bounds: { coords: 'sph', order: ['theta', 'rho', 'phi'], outer: [0, PI / 6], middle: ['0', '6'], inner: ['0', '2pi'] } },
        { name: '#3: ∫_(π/2)^(3π/2) ∫₀¹⁰ ∫₀^(2z) r³ dr dz dθ', f: 'x^2 + y^2', bounds: { coords: 'cyl', order: ['r', 'z', 'theta'], outer: [PI / 2, (3 * PI) / 2], middle: ['0', '10'], inner: ['0', '2z'] } },
        { name: '#3: ∫_(π/2)^π ∫₀^(2π) ∫₃⁴ ρ³ cos φ sin φ dρ dθ dφ', f: 'z', bounds: { coords: 'sph', order: ['rho', 'theta', 'phi'], outer: [PI / 2, PI], middle: ['0', '2pi'], inner: ['3', '4'] } },
        {
          name: '#5 as given (rectangular)',
          f: 'x^2 + y^2 + z^2',
          bounds: { coords: 'rect', order: ['x', 'y', 'z'], outer: [0, 10], middle: ['-1', '1'], inner: ['-sqrt(1 - y^2)', 'sqrt(1 - y^2)'] },
        },
        {
          name: '#6 as given (rectangular)',
          f: 'x*y*z',
          bounds: { coords: 'rect', order: ['z', 'x', 'y'], outer: [-5, 0], middle: ['-sqrt(25 - y^2)', 'sqrt(25 - y^2)'], inner: ['-sqrt(25 - x^2 - y^2)', 'sqrt(25 - x^2 - y^2)'] },
        },
      ],
    },
  ],
}
