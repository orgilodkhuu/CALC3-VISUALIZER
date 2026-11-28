# Calc 3 Visualizer — instructions for Claude Code

An interactive web app for a Multivariable Calculus course (MATH 260): one page per syllabus topic, used by the instructor on a classroom projector and by students on laptops. It **supplements** the paper worksheets; it does not replace them.

- **Live:** https://orgilodkhuu.github.io/CALC3-VISUALIZER/ (GitHub Action deploys every push to `main`)
- **Stack:** Vite + React, Three.js via react-three-fiber (+ drei), math.js (formulas, symbolic derivatives), KaTeX
- **Deadline:** Tue 12/1 bug fixes + projector test · **Thu 12/3** demo and handoff (link + one-page guide)
- **Worksheets:** `worksheets/*.pdf` (local only, git-ignored; numbered by topic, e.g. `22TripleIntegrals.pdf`). Read the topic's PDF **as text and as page images** before building it: figures carry information. Cloud sessions don't have this folder; ask for the PDF if needed.

## Commands

```bash
npm ci               # install
npm run dev          # dev server
npm run build        # must pass before every commit
npx vite preview     # serve the build (base path /CALC3-VISUALIZER/)
```

## Status (Sat 11/28)

- **Done (25 of 27):** 1–25. Topics 19, 20, 23 are on `main`; Topics 1 and 25 were built on branch `topics-1-25` (Oogii reviews before merging).
- **Next:** the **polish phase** (checklist below).
- **Later:** 26 (optimization, Lagrange) and 27 (Jacobian; worksheet not in `worksheets/` yet; would reuse `RegionScene`): not covered in class yet.

## Working agreements (keep them)

- **Ask Oogii before major design decisions** (2D vs 3D for a topic, how to control something in 3D, what to do when a worksheet is missing).
- **Simple screens first.** The instructor prefers uncluttered pages. **1–4 tabs per topic, by idea** (not one per worksheet problem). **One short caption** per tab; no worksheet questions on screen.
- **Worksheet functions go in an "Example" dropdown**; example names cite the problem number (`'#3a: (1, 2, 3) × (4, 5, 6)'`).
- **"Your own…" is the last Example option in every tab.** Picking it shows a box right under the dropdown with the inputs (formulas, path, points, bounds) and the view window, seeded from the example you were on, kept per tab. Never put custom inputs under More.
- **Minimal controls:** 1–3 main sliders and one or two key numbers up front; "Show the math" and extra toggles under **More**.
- **Show, don't just say:** when a theorem says two things are equal, the screen demonstrates it (e.g. Topic 10 walks all paths together; Topic 16 measures one wedge; Topic 17's paddle wheel spins fastest along curl F; Topic 21 shrinks the box).
- **Motion helps:** where an idea is about movement or change, add a "▶ Show the flow"-style button (off by default). Likely: 19, 20, 23.
- **Introduce new notation first** (e.g. Topic 9 opens with a position-vector tab).
- **3D vectors are set with component sliders**, not by dragging in 3D.
- **Use the worksheet's definitions and notation:** directional derivative = Δoutput/Δinput with Δinput = ‖v‖; dot product = ‖v_w‖‖w‖; forward differences; line-integral sum with r_i = r(t_i), Δr_i = r_{i+1} − r_i; 2D curl = lim ∮/ΔA with the square's lower-left corner at (a, b); Σ f(x_i, y_j) Δx Δy; polar Σ f r Δr Δθ; 3D curl = the axis with the greatest 2D curl; div = flux out of a small box with lower-left-back corner at (a, b, c) ÷ ΔV.
- **Wording:** app text, example names, code comments and docs in this public repo say "the worksheet" / "the instructor"; no gendered pronouns for the instructor. Check: `grep -rnE "\b([Hh]er|[Hh]is)\b" src README.md CLAUDE.md` prints nothing.
- **Projector first:** big text, high contrast, light background. Check 1280×800 and 1920×1080. Bad formula input shows a message, never a crash.
- **Git:** Oogii reviews before anything reaches `main` (pushing to `main` deploys the live site). Commit on a branch or ask before pushing to `main`.

## Architecture

```
src/App.jsx                  top bar, idea tabs, topic drawer; URL #/<topic>/<tab-id>; picks the scene (SCENES);
                             per-tab store (chosen example, "Your own" values, own path) while the app is open
src/topics/index.js          all 27 topics in syllabus order (a topic with `problems` gets a page)
src/topics/tNN-*.js          one file per topic: { problems: [tab, ...] }; tab fields merge with the chosen example
src/scenes/FunctionExplorer.jsx   'surface' (f: R²→R): cross sections, contours, table, partials, direction, gradient
src/scenes/DirectionTools.jsx     direction/gradient overlays, readouts, angle plot
src/scenes/VectorsScene.jsx       'vectors' (2D): ops, length, dot
src/scenes/FieldScene.jsx         'field' (2D F): probe, arrow scale, gradient check
src/scenes/LineScene.jsx          'line': position, param, sum, ftc (all paths + Play), compare
src/scenes/CurlScene.jsx          'curl': loop (∮/ΔA), map (curl shading); quantity 'div' = 2D divergence + Show the flow
src/scenes/GreenScene.jsx         'green': cells (small loops cancel), green (∮ vs ∬ curl)
src/scenes/BoxesScene.jsx         'boxes' (3D): columns f(x_i, y_j) under the surface (Topic 14)
src/scenes/RegionScene.jsx        'region' (2D): region from bounds + slice, polar coords, polar wedges (14, 16)
src/scenes/Vec3Scene.jsx          'vec3' (3D): cross product with parallelogram, plane through three points (18)
src/scenes/Field3Scene.jsx        'field3' (3D F): field, paths, curl (aimable paddle wheel), div (box + Show the flow),
                                  loop (20: small square ⊥ a, a set by component sliders, ∮/ΔA vs curl F · a/‖a‖)
src/scenes/SolidScene.jsx         'solid' (3D regions, 22, 24): region (solid from triple bounds, slice + inner "stick"),
                                  pieces (n³ boxes or curved pieces colored by f, Σ f ΔV vs ∭), coords (point in
                                  cylindrical/spherical, coordinate surfaces), piece (one measured ΔV)
src/scenes/LevelScene.jsx         'level' (f: R³→R, 11): level (f = c, c slider, several levels, grad arrows),
                                  gradient (point sliders, level surface through P, ∇f, direction v)
src/scenes/SurfaceScene.jsx       'surf' (r(s, t), 19, 20): pieces (one piece: u, v, ΔA = u × v), flux (pieces colored
                                  by F · ΔA, Σ vs ∬, Show the flow), stokes (small loops on the surface, Σ ∮ small
                                  loops, ∬ curl F · dA vs ∮_C, Walk the small loops). Very tall surfaces squash z.
src/scenes/GraphScene.jsx         'graph' (y = f(x), 1, 25): function (four ways), derivative (Δy/Δx vs f′), integral
                                  (Σ f(x_i) Δx vs ∫; F(b) − F(a) + warning when f blows up), ftc (Σ Δy = g(b) − g(a)),
                                  continuity (one-sided limits and slopes, zoom in). f, or data (a table)
src/scenes/LimitsScene.jsx        'limits' (25): surface near (0, 0), a path (axis, y = mx, y = kx²), limit along it vs f(0, 0)
src/scenes/GaussScene.jsx         'gauss' (23): cancel (n³ boxes, faces colored by flux, pull apart; inside faces
                                  cancel), theorem (∭ div F vs ∯ F · dA, S colored by F · n, dye fills R)
src/components/FieldLayer.jsx     2D: useField, arrows, PathLine, PathDirection, PaddleWheel, CurlShading, DyePuff2D
src/components/Field3.jsx         3D: useField3, useGrid3, FieldArrows3D (instanced), PaddleWheel3D, DyePuff3D
src/components/Surface3.jsx       surfaces: SmoothPatches, GridLines, ColoredQuads, PieceTiles, LoopLines, FlowThrough,
                                  LoopWalkers, signRGB, boxAround
src/components/Graph2D.jsx        2D graph with separate x and y scales (fills its box), curveD
src/components/PatchInputs.jsx    "Your own" surface: x, y, z (s, t), s and t limits, flip, for each part
src/components/Controls.jsx       Slider, Toggle, FormulaInput, ExamplePicker, CustomBox, NumBox, PairInput,
                                  TripleInput, RangeInputs, useCompiled
src/components/BoundsInputs.jsx   "Your own" region as iterated-integral bounds
src/components/TripleBoundsInputs.jsx  "Your own" solid: system (rect/cyl/sph), order, outer/middle/inner limits
src/components/              Viewer3D (math coords, z up; `overlay` = readout box), Axes (Label3D), Surface (NaN = not
                             drawn), Overlays3D (Arrow3D, Curve3D, Point3D), Plane2D (Handle, Arrow), Tex, RichText
src/lib/formula.js           safe math.js compile, partials, curl2D, gradientStrings, fmt()
src/lib/paths.js             2D paths, riemann(), lineIntegral(), regions, doubleIntegral()
src/lib/integrals.js         2D bounds (dydx, dxdy, drdt, dtdr), iterated(), boundary(), inside(), boxSum(), wedgeSum()
src/lib/vec3.js              3D vectors, compileField3 (symbolic curl/div), makePath3, lineIntegral3, boxFluxes
src/lib/triple.js            triple bounds, iterated3 (adds r / ρ² sin φ), pieceSum, solidFaces, sliceFace, innerStick,
                             solidPatches (the faces of R as outward surface patches, seams and points dropped)
src/lib/surface.js           parametric surfaces: compileSurface (patches), surfacePieces (u, v, ΔA), pieceFlux,
                             fluxIntegral, surfaceEdges (boundary vs inner edges/seams), boundaryIntegral, frame
src/lib/levels.js            sampleGrid (40³), valueRange, levelSurface(grid, c) by marching tetrahedra
src/lib/contours.js, view.js marching squares, auto z-range, ticks
```

A tab config:

```js
{ id: 'slopes', title: 'Slopes fₓ and f_y', scene: 'surface',
  caption: 'One sentence.', views: ['partials'],
  examples: [{ name: '#8: x² + 2y', f: 'x^2 + 2y', x: [-3, 3], y: [-3, 3], point: [1, 3] }] }
```

Surfaces (19, 20): `surface: [{ name, r: ['5cos(s)', '5sin(s)', 't'], s: [0, '2pi'], t: [0, 2], flip }]` (several parts allowed, e.g. a cylinder's side and top; `flip: true` uses ΔA = v × u). Solids (22, 23, 24): `bounds: { coords: 'cyl', order: ['theta', 'r', 'z'], outer: [0, 1], middle: ['1', '2'], inner: ['pi', '2pi'] }` with `f` (written order dθ dr dz; the r or ρ² sin φ is added automatically).

**3D labels:** `Label3D` (troika text) only has the glyphs in the bundled fonts; non-ASCII labels use `public/fonts/inter-math-*.woff` (Greek, Δ, ², √, π, ·, −). ∇ is not in it: write "grad f" in 3D labels. A missing glyph makes troika fetch a font from the internet (console "Failed to fetch"; breaks offline).

To add a scene: `src/scenes/XScene.jsx` taking `{ problem, examples, exampleIndex, onExample, onCustom, tabState, setTabState }`; register it in `SCENES` (App.jsx); panel order: caption → `<ExamplePicker>` → `{problem.isCustom && <CustomBox>…</CustomBox>}` → main controls → More. In "Your own" mode read values from `problem` and write with `onCustom(patch)`; keep the last formula that compiled. Keep mode state in the scene component so stage and panel share it. In 3D, draw many arrows with `FieldArrows3D` (one `Arrow3D` per arrow is slow) and animate with `useFrame`. Keep README's file list current.

## Testing before every commit

1. `npm run build` passes.
2. Screenshot every tab and every example (including "Your own…") at 1280×800 and 1920×1080 with headless Chrome (e.g. Playwright, `--use-angle=swiftshader` for WebGL), failing on any page error or console error. The tab list comes from `TOPICS.filter(t => t.problems)` in `src/topics/index.js`. Look at the screenshots.
3. Script the interactions: drag handles, sliders, a bad formula (message, no crash), "Your own" → a worksheet example → back keeps the inputs. Measure animations (e.g. the dye puff's spread at two times).
4. Check numbers against the worksheet answers with a small node script importing `src/lib/*.js` and the topic config.
5. Run the wording grep above.

## Polish phase checklist (after the remaining topics)

- Visual design pass: one palette across scenes (orange = the point/F, blue = path, purple = second path / v × w, green/red = positive/negative), consistent fonts, spacing and readout style.
- Projector test at 1280×800 and 1920×1080; contrast of the gray field arrows; dot sizes in animations.
- One-page "how to use this in class" guide: topics, tabs, Example list, "Your own…", More, Reset view, Play / Show the flow.
- "Your own…" values are lost on reload; decide whether to save them to localStorage.
- Long example names are cut off in the dropdown at 1280 (e.g. Topics 12, 17): shorten or widen the panel.
- Touch/trackpad dragging; performance on a classroom PC (3D arrows in 12, 17, 21; Topic 14 at 30 × 30).
- The drawer should mark which topics are ready (26, 27 still say "coming soon").
- Topic 9 "Adding up F · Δr": single-path examples show "Path from the example" in the Path list; show the r(t) formula instead.
- Topic 10 FTC table: column headers are small.
- Topic 14: for non-rectangular regions, boxes are kept when their center is in R; maybe say so in the caption.
- Topic 16 wedges: the readout can still cover part of some regions at 1280.
- Topic 17: "curl F" and "u" labels overlap when the axle is aimed along curl F; paddle blades are large at some sizes.
- Topic 18: with nearly parallel v and w (#3a) the v/w labels overlap.
- Topic 21: the worksheet's corner-anchored box converges slowly (117.5 vs 116 at side 0.01); optional "centered box" under More.
- 3D readouts (top right) can cover axis labels at 1280; consider moving them into the panel or making them collapsible.
- Topics 22/24 pieces: kept when the center is in R, so curved edges converge unevenly (24 #3c half cone: 332k with 8 pieces per side vs exact 251k).
- Topic 22 "Regions": worksheet #6b paraboloid looks odd because its bounds as written reverse past r = √5 (see notes).
- Topic 24 "Cylindrical and spherical": at 1920 the picture is small (fixed box ±6). "Small pieces dV": edge labels can overlap on thin pieces.
- Topic 11: "Several levels" + "Gradient vectors" together is busy; the gradient tab's point P is not kept in the "Your own" store.

## Notes from the worksheets

- **Sheet 4 #1b (typos to mention to the instructor):** the formula should be 100 − (x − 6)² − (y − 8)², and f₍₃,₄₎(1,2) should be f₍₃,₄₎(5,1). The app uses the corrected versions.
- **Sheet 10 #6:** F read as (y² − x⁻², 3y² + 2xy); with f = xy² + 1/x + y³ the answer is −36.8. To confirm.
- **Stand-in functions** (the worksheet figure has no formula): Topic 2 "x·y" and "one peak, one pit"; Topic 7 "Hills and valleys"; Topic 9 sign tab F = (−2, 1) with paths A, B, C traced by eye, and (sin y, cos x); Topic 13 shear (y, 0); Topic 17 (z, 0, −x); Topic 21 "spreading out / flowing in / same everywhere", (x², 0, 0), and 2D (x, y), (−x, −y), (−y, x).
- **Topic 9 #1b** has no F on the worksheet; the example pairs the curve with F = (−y, x).
- **Topic 14:** #3a, #3b, #7 (pictures/table) not in the app. **Topic 16:** #4a bounds read from the PDF text; #5 shows only its region; #4b and #7 not in the app.
- **Topic 12:** #2 paths C (line) and D (x, then y, then z) from (1, 2, 10) to (3, 5, 7): F = (0, −z, y) gives −36 vs −45. #2b: 56 and 27. #3's F = ∇(x²z + 2xyz + y³/3): helix integral = 36π. #6 fields use two paths from (−2, −2, −1) to (2, 2, 2) (not from the worksheet).
- **Topic 17:** #4 F = (xyz, x − z, x + y) at (1, 1, 0): curl = (2, 0, 1); 2D curl around (4, 3, 0) = 1.6.
- **Topic 18:** #1 and #2 (pictures) not in the app; #4 uses v = (3, 0, 0), w = 5(cos π/3, sin π/3, 0).
- **Topic 21:** #4a div F(1, 2, 3) = 116; #5a 2D div = 3; #5b pictures not reproduced.
- **Topic 22:** #5's 2nd and 4th integrals are "not possible" as written (not in the app; typing them in "Your own" shows the error). #5c = −20833.33 (−10⁶/48). #6c tetrahedron volume 24. **#6b looks like a typo:** z from x² + y² to 5 over the disk of radius 5 reverses where x² + y² > 5, so as written ∭ = −7199.5 (volume −589); maybe the middle limits should be ±√(5 − x²) (then ∭ z dV = 125π/3 ≈ 130.9). To ask. #3 (table) and #7 (picture) not in the app.
- **Topic 24:** #3: a 4.5π = 14.137, b 144π(1 − cos π/6) = 60.609, c 80000π = 251327, d −137.445. #5 and #6 shown "as given (rectangular)". #4 pictures not in the app.
- **Topic 11:** #7 lake T has no formula; stand-in T = 15 − (x − 5) + 2(y − 10) + 3(z − 2) + (z − 2)²/2 matches T(5,10,2) = 15, T_x = −1, T_y = 2, T_z = 3, T_zz = 1. #6b's f is not shown (it's the answer). Directional derivative uses the Topic 4 convention f_v = ∇f · v/‖v‖ (#5b: 32/7).

- **Topic 19:** #2 = −2, #4 = 445.5, #5 = π/2 with the outward orientation of the picture (u × v as written points inward: −π/2), #6a 12, #6b −90π, #6c 4 (triangle as r = (3, 2s, t(1 − s))). #1 (pictures), #3 (only parameterizations: shown in "Small pieces") have no F. The sum uses F at the corner r_ij, so it converges slowly (#4: 405 with 9 × 9).
- **Topic 20:** #2a curl F = (1, 2z − 2, y) = (1, 8, 4) at (3, 4, 5); #2c 9, 4, −4, 8, 6; #2d ∮ ≈ 0.04 and 0.06 (read "perpendicular to the xy-plane … counter-clockwise viewed from above" as a horizontal square). #4 = 78 (C: (2,0,0) → (2,3,0) → (0,3,5) → (0,0,5)); #5 = 0 (side +100π, top −100π). #1 (pictures) not in the app.
- **Topic 23:** #2 wedge 0 ≤ x ≤ 4, 0 ≤ y ≤ 5, x/2 ≤ z ≤ 2: 80; #3 cylinder along the x-axis, radius 3, 0 ≤ x ≤ 10: 990π ≈ 3110.18. In "Small boxes add up", boxes are kept when the center is in R, so for the wedge the boxes' total (91.6 at n = 8) is the staircase's flux, not 80.
- `iterated3` now uses a cosine substitution at each level (√ limits are much more accurate): Topic 22 #6b as written is −7199.48 (exact; was −7199.80).

- **Topic 1:** #6: f(2) = 21, f′(2) = 20, ∫₁³ f = 45.33, ∫₁³ f′ = 40. #8: g(3) = 27, g′(3) = 27(ln 3 + 1) ≈ 56.66, ∫₁⁴ xˣ ≈ 113.34, ∫₁⁴ g′ = 255. #5 table: Δy/Δx at 2 = −10 (forward), left sum ∫₁³ k = 45, ∫₁³ k′ = −34. #4's g has no formula: stand-in g = (18/π) atan(1.5(x − 2)). #2, #7 (units, words) and #9 (rules) not in the app.
- **Topic 25:** #2's graph has no formula: a piecewise stand-in traced from the picture (hole at −8, asymptote at −1.25, jump at 2; corners at −6, 6, 8, 10; vertical tangent at 1). #3: along y = mx the limit is m/(1 + m²); #4: along y = kx² it is k/(1 + k²) (lines give 0); #5 continuous, not differentiable. #6's pictured fields have no formulas: stand-ins (−y, x)/(x² + y²) (∮ = 2π, ∬ = 0) and (−y, x)(9 − x² − y²) (0 = 0). #7b–d not in the app. One-sided limits use a step of 1e-9: math.js treats numbers within 1e-12 as equal.
- GreenScene shades curl relative to the largest |curl| inside R (was: the whole view).

## Open questions for the instructor

Is the amount on screen comfortable? Which topics are hardest on paper? Students too, or projector only? Laptop or classroom PC, which browser? Formulas for the pictured fields (Topics 9, 13, 17, 21)? Sheet 4, Sheet 10 and Topic 22 #6b notes above. The Topic 27 worksheet.
