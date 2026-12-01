import { useState } from 'react'

// Folding is remembered (in this browser) for every readout: fold once and the pictures stay clear.
const KEY = 'calc3-visualizer-readout-folded'
const load = () => {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/** A readout box on top of a picture, with a – button to fold it away (and "Show the numbers" to bring it back). */
export default function Readout({ className = '', children }) {
  const [folded, setFolded] = useState(load)
  const set = (f) => {
    setFolded(f)
    try {
      window.localStorage.setItem(KEY, f ? '1' : '0')
    } catch {
      // not saved: fine
    }
  }
  if (folded)
    return (
      <div className={`${className} readout-folded`}>
        <button className="readout-show" onClick={() => set(false)}>
          Show the numbers
        </button>
      </div>
    )
  return (
    <div className={`${className} has-toggle`}>
      <button className="readout-toggle" onClick={() => set(true)} title="Hide the numbers" aria-label="Hide the numbers">
        –
      </button>
      {children}
    </div>
  )
}
