# Calc 3 Visualizer

Interactive 3D visuals for Multivariable Calculus, organized by syllabus topic.
Runs in any modern browser from one link: no install, no login.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

## Deploy (GitHub Pages)

1. Create an empty GitHub repo (e.g. `calc3-visualizer`) and push this folder to `main`.
2. In the repo: **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` rebuilds and publishes to `https://<user>.github.io/<repo>/`.

## Project layout

```
src/
  App.jsx                    top bar, problem tabs, topic drawer; URL is #/<topic>/<problem>; saves "Your own" inputs
  Guide.jsx                  "How to use this in class" page (#/guide), prints on one page
  topics/index.js            MATH 260 topics in syllabus order (numbers match the topic worksheets)
  topics/tNN-*.js            one config per topic: 2–4 idea tabs, examples from the worksheet
  scenes/FunctionExplorer.jsx  the f: R^2 -> R scene (Topics 2, 3, 4, 7)
  scenes/DirectionTools.jsx  directional derivative and gradient pieces
  scenes/VectorsScene.jsx    2D vectors with draggable tips (Topics 5, 6)
  scenes/FieldScene.jsx      2D vector field (Topic 8)
  scenes/LineScene.jsx       paths in a field: Riemann sum of F·Δr, r(t), FTC, path (in)dependence (Topics 9, 10)
  scenes/CurlScene.jsx       2D curl: circulation ÷ area, paddle wheel, curl shading (Topic 13)
  scenes/GreenScene.jsx      Green's theorem: small loops cancel; ∮ vs ∬ curl (Topic 15)
  scenes/BoxesScene.jsx      double integrals as volume: 3D boxes under z = f(x, y) (Topic 14)
  scenes/RegionScene.jsx     regions from iterated-integral bounds, polar coordinates, polar wedges (Topics 14, 16)
  scenes/Vec3Scene.jsx       3D vectors: cross product with its parallelogram, plane through three points (Topic 18)
  scenes/Field3Scene.jsx     3D vector fields: arrows, two paths A/B, curl as the best paddle-wheel axis,
                             flux out of a small box, ∮ around a small square ÷ ΔA (Topics 12, 17, 20, 21)
  scenes/SolidScene.jsx      solids from triple-integral bounds (slice + inner stick), small pieces ΔV with
                             Σ f ΔV vs ∭, cylindrical/spherical coordinates, one measured piece dV (Topics 22, 24)
  scenes/LevelScene.jsx      f: R^3 -> R: level surfaces f = c, gradient at a point (Topic 11)
  scenes/SurfaceScene.jsx    parametric surfaces r(s, t): pieces ΔA = u × v, flux Σ F · ΔA vs ∬, Stokes'
                             small loops adding up to ∮ around the edge (Topics 19, 20)
  scenes/GraphScene.jsx      y = f(x): a function four ways, Δy/Δx, Σ f(x_i) Δx, the FTC as Σ Δy, continuity and
                             differentiability with zoom (Topics 1, 25)
  scenes/LimitsScene.jsx     limits of f(x, y) at (0, 0) along paths (Topic 25)
  scenes/GaussScene.jsx      divergence theorem: small boxes whose inside faces cancel, ∭ div F vs ∯ F · dA,
                             dye flowing out of the solid (Topic 23)
  components/Field3.jsx      shared 3D field pieces: useField3, instanced field arrows, 3D paddle wheel
  components/Surface3.jsx    surface drawing: smooth patches, grid lines, colored pieces, flow through a
                             surface, dots walking small loops
  components/Readout.jsx     readout box on a picture that folds away
  components/Graph2D.jsx     2D graph with separate x and y scales
  components/PatchInputs.jsx  "Your own" surface: r(s, t) and the s, t limits for each part
  components/BoundsInputs.jsx  "Your own" region typed as iterated-integral bounds
  components/TripleBoundsInputs.jsx  "Your own" solid typed as triple-integral bounds (rect, cyl, sph)
  components/FieldLayer.jsx  shared field pieces: useField, arrows, paths, paddle wheel, curl shading
  components/Viewer3D.jsx    3D stage: math coords (z up), auto camera fit, z-squeeze, reset
  components/Axes.jsx        axes, grid, numbers; Label3D for camera-facing text
  components/Surface.jsx     surface mesh with clipping, domain-edge snapping, jump handling
  components/Overlays3D.jsx  curves, points, slice planes, level curves, tangent plane
  components/Plot2D.jsx      SVG plots: cross sections, contour map
  components/ValueTable.jsx  click-to-reveal table of f(x, y)
  lib/formula.js             safe formula compiler + symbolic partial derivatives (math.js)
  lib/contours.js            marching squares for level curves
  lib/vec3.js                3D vectors, fields with symbolic curl/div, 3D paths and line integrals, box fluxes
  lib/integrals.js           bounds (dy dx, dx dy, dr dθ, dθ dr), iterated integrals, box and wedge sums
  lib/triple.js              triple bounds in x y z / r θ z / ρ θ φ, ∭ as written, piece sums, faces of the solid
                             (also as outward surface patches)
  lib/surface.js             parametric surfaces: pieces ΔA, Σ F · ΔA, ∬ F · dA, boundary edges and ∮
  lib/levels.js              level surfaces f(x, y, z) = c by marching tetrahedra
  lib/paths.js               paths r(t), Riemann sums, line integrals, regions, double integrals
public/fonts/                Inter font, bundled so labels work offline (inter-math-*: with Greek and math symbols)
```

## Adding a tab

Tabs are ideas (2–4 per topic), not worksheet problems. Worksheet functions go in `examples`.
Every field is documented at the top of `src/scenes/FunctionExplorer.jsx`.

```js
{ id: 'cross-sections', title: 'Cross sections',
  caption: 'Slice the surface at a fixed x or a fixed y. Each slice is a curve.',
  views: ['cross'], x: [-2, 2], y: [-2, 2], slices: { x: [-1, 0, 1], y: [-1, 0, 1] },
  examples: [{ name: 'y³ − x²', f: 'y^3 - x^2' }, { name: 'x² + y²', f: 'x^2 + y^2' }] }
```

Keep pages simple: one caption sentence, the main sliders only (extra toggles go under "More"
automatically; list the ones that must be up front in `controls`).

## Adding a topic

Create `src/topics/tNN-name.js` exporting `{ problems: [...] }` and spread it into the topic's
entry in `src/topics/index.js`. Topics that need a new kind of picture (vectors, vector fields,
regions) get a new scene in `src/scenes/`.

## Formula syntax

`^` powers, `*` multiply (`x*y`, not `xy`), `sin cos tan exp ln sqrt abs`, constants `pi`, `e`.
A leading `z =` or `f(x,y) =` is ignored. Bad input shows a message and keeps the last good surface.
