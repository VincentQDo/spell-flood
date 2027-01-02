import defaults from '../src/bossSizes.json' with { type: 'json' }

const slot = 'spell-flood.boss-sizes.1'

export function loadSizes() {
  const sizes = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(slot))
    for (const type of Object.keys(defaults)) {
      const value = saved?.[type]
      if (Number.isInteger(value) && value >= 50 && value <= 175) sizes[type] = value
    }
  } catch {
    // A private browser can block storage. Preview still works in the editor.
  }
  return sizes
}

export function saveSizes(sizes) {
  try {
    localStorage.setItem(slot, JSON.stringify(sizes))
    return true
  } catch {
    return false
  }
}
