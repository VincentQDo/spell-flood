// The portable file and desktop shell already contain every asset. Don't try
// to register workers in those contexts, or against the Vite dev server.
const bundled = !!window.offline || location.protocol === 'spell:'
const supported =
  !bundled && import.meta.env.PROD && isSecureContext && 'serviceWorker' in navigator
const apple =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
let state = bundled ? 'ready' : supported ? 'loading' : 'unsupported'
let prompt,
  installed = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches
let onChange = () => {}
let job = 0

function update(value) {
  state = value
  onChange()
}
function check(worker, repair = false) {
  const id = ++job
  const channel = new MessageChannel()
  const timer = setTimeout(() => finish(false), repair ? 120000 : 12000)
  function finish(ready) {
    clearTimeout(timer)
    channel.port1.close()
    if (id === job) update(ready ? 'ready' : 'missing')
  }
  channel.port1.onmessage = (event) => finish(event.data)
  try {
    worker.postMessage(repair ? 'repair' : 'check', [channel.port2])
  } catch {
    finish(false)
  }
}
async function register() {
  const sw = navigator.serviceWorker
  if (sw.controller) check(sw.controller)
  try {
    const reg = await sw.register('./sw.js', { scope: './', updateViaCache: 'none' })
    const watch = () => {
      const worker = reg.installing
      if (!worker) return
      worker.addEventListener('statechange', () => {
        if (worker.state === 'redundant' && !sw.controller) update('missing')
        if (worker.state === 'installed' && sw.controller && reg.active) update('update')
      })
    }
    reg.onupdatefound = watch
    watch()
    if (reg.waiting && sw.controller) update('update')
    else if (!sw.controller && !reg.installing && !reg.active && !reg.waiting) update('missing')
    else if (!sw.controller) {
      const ready = await sw.ready
      if (ready.active) check(ready.active)
    }
  } catch {
    if (!sw.controller) update('missing')
  }
}

export function startOffline(change) {
  onChange = change
  change()
  if (!supported) return
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt = event
    change()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    prompt = null
    change()
  })
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (navigator.serviceWorker.controller) check(navigator.serviceWorker.controller)
    else update('missing')
  })
  window.addEventListener('online', () => {
    if (state === 'missing') retryOffline()
  })
  register()
}
export async function retryOffline() {
  if (!supported) return
  update('loading')
  if (navigator.serviceWorker.controller) check(navigator.serviceWorker.controller, true)
  else await register()
}
export async function installGame() {
  const event = prompt
  if (!event) return
  prompt = null
  try {
    await event.prompt()
    await event.userChoice
  } finally {
    onChange()
  }
}
export function offlineInfo() {
  const info = {
    loading: [
      'Saving game…',
      'Preparing offline play',
      'Keep this open while the game saves the art, audio and game files for offline play.',
    ],
    missing: [
      'Retry offline',
      'Offline files incomplete',
      'Connect to the internet and retry. Allow site storage and check available space.',
    ],
    unsupported: [
      'Local saves',
      'Online play only',
      'Open the web build over HTTPS in a browser that supports offline storage.',
    ],
    update: [
      'Update ready',
      'Update ready',
      'Close all copies of the game, then reopen it to use the new version.',
    ],
    ready: [
      'Offline ready',
      'Ready to play offline',
      bundled
        ? 'All game files are included in this copy.'
        : installed
          ? 'This device has a copy of the game, including music and effects.'
          : apple
            ? 'In Safari, tap Share → Add to Home Screen. Open the icon online once and wait for Offline ready.'
            : prompt
              ? 'Install the game for one-tap access from your home screen.'
              : 'Use Install app or Add to Home screen in your browser menu if available.',
    ],
  }[state]
  return {
    label: info[0],
    title: info[1],
    help: info[2],
    state,
    canInstall: !!prompt && !installed && state === 'ready',
  }
}
