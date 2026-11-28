import t02 from './t02-functions-r2-r.js'
import t03 from './t03-partial-derivatives.js'
import t04 from './t04-directional-derivatives.js'
import t05 from './t05-vectors.js'
import t06 from './t06-dot-product.js'
import t07 from './t07-gradient.js'
import t08 from './t08-vector-fields.js'
import t09 from './t09-line-integrals.js'
import t10 from './t10-ftc-2d.js'
import t13 from './t13-curl-2d.js'
import t15 from './t15-greens-theorem.js'
import t14 from './t14-double-integrals.js'
import t16 from './t16-polar-coordinates.js'
import t11 from './t11-functions-r3-r.js'
import t12 from './t12-functions-r3-r3.js'
import t17 from './t17-curl-3d.js'
import t18 from './t18-cross-product.js'
import t21 from './t21-divergence.js'
import t22 from './t22-triple-integrals.js'
import t24 from './t24-cylindrical-spherical.js'
import t01 from './t01-calculus-review.js'
import t25 from './t25-continuity.js'
import t19 from './t19-surface-integrals.js'
import t20 from './t20-stokes-theorem.js'
import t23 from './t23-divergence-theorem.js'

/**
 * MATH 260 topics in syllabus order (numbers match the topic worksheets).
 * A topic with `problems` gets a page; the rest show "coming soon".
 * See t02 for the problem config format.
 */
export const TOPICS = [
  { n: 1, title: 'Calculus Review', ...t01 },
  { n: 2, title: 'Functions f: ℝ² → ℝ', ...t02 },
  { n: 3, title: 'Partial Derivatives', ...t03 },
  { n: 4, title: 'Directional Derivatives', ...t04 },
  { n: 5, title: 'Vectors', ...t05 },
  { n: 6, title: 'Dot Products', ...t06 },
  { n: 7, title: 'The Gradient', ...t07 },
  { n: 8, title: 'Functions F: ℝ² → ℝ² (vector fields)', ...t08 },
  { n: 9, title: 'Line Integrals', ...t09 },
  { n: 10, title: 'The 2D FTC', ...t10 },
  { n: 11, title: 'Functions f: ℝ³ → ℝ', ...t11 },
  { n: 12, title: 'Functions F: ℝ³ → ℝ³', ...t12 },
  { n: 13, title: 'The 2D Curl', ...t13 },
  { n: 14, title: 'Double Integrals', ...t14 },
  { n: 15, title: "Green's Theorem", ...t15 },
  { n: 16, title: 'Polar Coordinates', ...t16 },
  { n: 17, title: 'The 3D Curl', ...t17 },
  { n: 18, title: 'The Cross Product', ...t18 },
  { n: 19, title: 'Surface Integrals', ...t19 },
  { n: 20, title: "Stokes' Theorem", ...t20 },
  { n: 21, title: 'Divergence', ...t21 },
  { n: 22, title: 'Triple Integrals', ...t22 },
  { n: 23, title: 'The Divergence Theorem', ...t23 },
  { n: 24, title: 'Cylindrical & Spherical Coordinates', ...t24 },
  { n: 25, title: 'Continuity & Differentiability', ...t25 },
  { n: 26, title: 'Optimization, Lagrange Multipliers' },
  { n: 27, title: 'Change of Coordinates, The Jacobian' },
]
