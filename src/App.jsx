import { Component, useEffect, useState } from 'react'
import { OwnContext } from './components/Controls.jsx'
import Guide from './Guide.jsx'
import { TOPICS } from './topics/index.js'
import FunctionExplorer from './scenes/FunctionExplorer.jsx'
import VectorsScene from './scenes/VectorsScene.jsx'
import FieldScene from './scenes/FieldScene.jsx'
import LineScene from './scenes/LineScene.jsx'
import CurlScene from './scenes/CurlScene.jsx'
import GreenScene from './scenes/GreenScene.jsx'
import BoxesScene from './scenes/BoxesScene.jsx'
import RegionScene from './scenes/RegionScene.jsx'
import Vec3Scene from './scenes/Vec3Scene.jsx'
import Field3Scene from './scenes/Field3Scene.jsx'
import SolidScene from './scenes/SolidScene.jsx'
import LevelScene from './scenes/LevelScene.jsx'
import SurfaceScene from './scenes/SurfaceScene.jsx'
import GaussScene from './scenes/GaussScene.jsx'
import GraphScene from './scenes/GraphScene.jsx'
import LimitsScene from './scenes/LimitsScene.jsx'

// Which scene draws a tab (config `scene`); surfaces are the default.
const SCENES = {
  surface: FunctionExplorer,
  vectors: VectorsScene,
  field: FieldScene,
  line: LineScene,
  curl: CurlScene,
  green: GreenScene,
  boxes: BoxesScene,
  region: RegionScene,
  vec3: Vec3Scene,
  field3: Field3Scene,
  solid: SolidScene,
  level: LevelScene,
  surf: SurfaceScene,
  gauss: GaussScene,
  graph: GraphScene,
  limits: LimitsScene,
}

/** URL: #/<topic>/<problem>, e.g. #/2/3a, so the instructor can bookmark a problem. */
function parseHash() {
  const [, t, p] = window.location.hash.split('/')
  if (t === 'guide') return { guide: true, topic: { n: 'guide', title: 'How to use this in class' }, problem: null }
  const topic = TOPICS.find((x) => String(x.n) === t) ?? TOPICS.find((x) => x.problems)
  const problem = topic.problems?.find((x) => x.id === decodeURIComponent(p ?? '')) ?? topic.problems?.[0]
  return { topic, problem }
}

function useRoute() {
  const [route, setRoute] = useState(parseHash)
  useEffect(() => {
    const on = () => setRoute(parseHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

/**
 * A tab plus its examples: picking an example merges its fields over the tab's defaults
 * and restarts the scene with that setup. The last choice, "Your own…" (index = examples.length),
 * starts as a copy of the example you were on; what you type is kept in `store` (per tab),
 * so you can switch to the worksheet examples and come back to yours.
 */
function ProblemPage({ tab, store, setStore }) {
  const examples = tab.examples ?? []
  const OWN = examples.length
  const ex = Math.min(store.ex ?? 0, OWN)
  const seedOf = (i) => {
    const { name, ...seed } = examples[i] ?? {} // eslint-disable-line no-unused-vars
    return seed
  }
  const pick = (i) => {
    if (i === OWN && !store.custom) setStore({ ex: i, custom: seedOf(ex), seedFrom: ex })
    else setStore({ ex: i })
  }
  const onCustom = (patch) => setStore((s) => ({ custom: { ...s.custom, ...patch } }))
  // "Start over": your own inputs go back to the example they were copied from.
  const reset = () => setStore((s) => ({ custom: seedOf(s.seedFrom ?? 0), resets: (s.resets ?? 0) + 1 }))
  const problem =
    ex === OWN && examples.length ? { ...tab, ...store.custom, isCustom: true } : { ...tab, ...(examples[ex] ?? {}) }
  const Scene = SCENES[tab.scene ?? 'surface']
  return (
    <OwnContext.Provider value={{ reset, from: examples[store.seedFrom ?? 0]?.name }}>
      <Scene
        key={`${ex}-${store.resets ?? 0}`}
        problem={problem}
        examples={examples}
        exampleIndex={ex}
        onExample={pick}
        onCustom={onCustom}
        tabState={store}
        setTabState={(patch) => setStore(patch)}
      />
    </OwnContext.Provider>
  )
}

/** If a tab crashes (e.g. saved inputs from an older version), say so and offer to clear that tab. */
class TabGuard extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="coming-soon">
        <h2>This tab could not be drawn.</h2>
        <p>{String(this.state.error.message ?? this.state.error)}</p>
        <button
          className="small"
          onClick={() => {
            this.props.onReset()
            this.setState({ error: null })
          }}
        >
          Reset this tab
        </button>
      </div>
    )
  }
}

// Per-tab memory (chosen example, "Your own" inputs) is saved in this browser, so it survives a reload.
const SAVE_KEY = 'calc3-visualizer-tabs-v1'
function loadStores() {
  try {
    return JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

const link = (t, p) => `#/${t.n}${p ? `/${encodeURIComponent(p.id)}` : ''}`

export default function App() {
  const { topic, problem, guide } = useRoute()
  const [navOpen, setNavOpen] = useState(false)
  // Per-tab memory while the app is open: chosen example, "Your own" inputs, own path.
  const [stores, setStores] = useState(loadStores)
  useEffect(() => {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(stores))
    } catch {
      // private window or storage full: keep working without saving
    }
  }, [stores])
  const storeKey = problem ? `${topic.n}/${problem.id}` : ''
  const setStore = (patch) =>
    setStores((all) => {
      const cur = all[storeKey] ?? {}
      const p = typeof patch === 'function' ? patch(cur) : patch
      return { ...all, [storeKey]: { ...cur, ...p } }
    })

  // Close the topic drawer after choosing a topic.
  useEffect(() => setNavOpen(false), [topic.n])

  return (
    <div className="app">
      <header className="topbar">
        <button className="nav-toggle" onClick={() => setNavOpen((o) => !o)} title="All topics">
          ☰
        </button>
        {!guide && <span className="topic-num">{topic.n}.</span>}
        <h1>{topic.title}</h1>
        {topic.problems?.length > 1 && (
          <nav className="tabs" aria-label="Ideas in this topic">
            {topic.problems.map((p) => (
              <a key={p.id} href={link(topic, p)} className={p.id === problem?.id ? 'active' : ''}>
                {p.title}
              </a>
            ))}
          </nav>
        )}
      </header>

      {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} />}
      <nav className={`drawer ${navOpen ? 'open' : ''}`} aria-label="Topics">
        <a className={`drawer-guide ${guide ? 'active' : ''}`} href="#/guide">
          How to use this in class
        </a>
        <div className="drawer-title">MATH 260 topics</div>
        <ol>
          {TOPICS.map((t) => (
            <li key={t.n} value={t.n}>
              <a href={link(t)} className={`${t.n === topic.n ? 'active' : ''} ${t.problems ? '' : 'soon'}`}>
                {t.title}
                {!t.problems && <span className="soon-tag">later</span>}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <main className="content">
        {guide ? (
          <Guide />
        ) : problem ? (
          <TabGuard key={storeKey} onReset={() => setStores((all) => ({ ...all, [storeKey]: {} }))}>
            <ProblemPage key={storeKey} tab={problem} store={stores[storeKey] ?? {}} setStore={setStore} />
          </TabGuard>
        ) : (
          <div className="coming-soon">
            <h2>
              {topic.n}. {topic.title}
            </h2>
            <p>This topic is coming soon.</p>
          </div>
        )}
      </main>
    </div>
  )
}
