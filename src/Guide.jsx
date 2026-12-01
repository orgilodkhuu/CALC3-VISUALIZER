import { TOPICS } from './topics/index.js'

/**
 * "How to use this in class": one page, opened from the topic drawer (#/guide), styled to print on one sheet.
 * The topic list is generated from src/topics, so it stays current.
 */
export default function Guide() {
  const ready = TOPICS.filter((t) => t.problems)
  const later = TOPICS.filter((t) => !t.problems)
  return (
    <div className="guide">
      <div className="guide-head">
        <h2>Calc 3 Visualizer: how to use it in class</h2>
        <button className="small no-print" onClick={() => window.print()}>
          Print this page
        </button>
      </div>
      <p className="guide-lead">
        One page per worksheet topic, for the projector and for students’ laptops. It goes with the paper worksheets; it
        does not replace them. Link: <b>orgilodkhuu.github.io/CALC3-VISUALIZER</b>
      </p>

      <div className="guide-cols">
        <section>
          <h3>Find a page</h3>
          <ul>
            <li>
              <b>☰</b> (top left) lists the topics by worksheet number. The <b>tabs</b> across the top are the ideas of
              that topic, usually in worksheet order.
            </li>
            <li>The address changes with the tab (e.g. …/#/20/stokes): bookmark it to open that tab directly.</li>
          </ul>

          <h3>On every tab</h3>
          <ul>
            <li>
              <b>Caption</b> (right panel): one sentence on what the picture shows.
            </li>
            <li>
              <b>Example</b>: the worksheet’s functions, named by problem number (“#3a: …”).
            </li>
            <li>
              <b>Your own…</b> (last in the list): type your own formulas, points or bounds. They start as a copy of the
              example you were on, stay when you switch examples, and are saved in this browser. <b>↺ Start over</b>{' '}
              copies the example again.
            </li>
            <li>
              <b>Sliders</b> for the main quantities; <b>More</b> holds the extra switches and the formulas behind the
              numbers.
            </li>
          </ul>

          <h3>Moving things</h3>
          <ul>
            <li>2D: drag the orange points and arrow tips.</li>
            <li>
              3D: <b>drag</b> to turn, <b>scroll</b> (or pinch) to zoom, <b>right-drag</b> to slide. <b>Reset view</b>{' '}
              brings the picture back.
            </li>
            <li>
              <b>▶ Show the flow</b>, <b>▶ Play</b>, <b>▶ Walk…</b>: motion for ideas about change (off until pressed).
            </li>
            <li>
              The numbers box on the picture has a <b>–</b> button to fold it away; <b>Show the numbers</b> brings it
              back.
            </li>
          </ul>

          <h3>Typing formulas</h3>
          <ul>
            <li>
              <code>^</code> powers, <code>*</code> to multiply (<code>x*y</code>, not <code>xy</code>), <code>sqrt</code>{' '}
              <code>sin</code> <code>cos</code> <code>tan</code> <code>exp</code> <code>ln</code> <code>abs</code>,{' '}
              <code>pi</code>. Limits accept <code>2pi</code> or <code>pi/3</code>.
            </li>
            <li>A typo shows a red message under the box; the last good picture stays on screen.</li>
          </ul>

          <h3>On the projector</h3>
          <ul>
            <li>Use the browser’s full screen (F11, or ⌃⌘F on a Mac). Tested at 1280 × 800 and 1920 × 1080.</li>
            <li>Colors: orange = the point or F, blue = the path, purple = a second vector or path, green / red = positive / negative.</li>
          </ul>
        </section>

        <section>
          <h3>Topics and tabs</h3>
          <table className="guide-topics">
            <tbody>
              {ready.map((t) => (
                <tr key={t.n}>
                  <td className="guide-n">{t.n}</td>
                  <td>
                    <a href={`#/${t.n}`}>{t.title}</a>
                    <div className="guide-tabs">{t.problems.map((p) => p.title).join(' · ')}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {later.length > 0 && <p className="guide-later">Later: {later.map((t) => `${t.n}. ${t.title}`).join('; ')}.</p>}
        </section>
      </div>
    </div>
  )
}
