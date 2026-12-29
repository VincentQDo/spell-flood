const shapes = {
  forest:
    'M6 0h2v2h1v2h1v1H9v1h2v2h1v1H9v1h2v1h1v2H8v3H6v-3H1v-2h2v-1h1V9H2V7h1V6h2V5H4V4h1V2h1zM13 4h1v2h1v2h1v1h-2v1h1v1h1v2h-2v2h-1V9h-1V7h-1V6h2z',
  play: 'M3 1h2v1h2v1h2v1h2v1h2v2h2v2h-2v2h-2v1H9v1H7v1H5v1H3z',
  book: 'M0 3h1v10h5v1h4v-1h5V3h1v11h-5v1H5v-1H0zM2 2h4v1h1v9H6v-1H2zM9 3h1V2h4v9h-4v1H9z',
  gear: 'M6 0h4v2h2V1h2v1h1v2h-1v2h2v4h-2v2h1v2h-1v1h-2v-1h-2v2H6v-2H4v1H2v-1H1v-2h1v-2H0V6h2V4H1V2h1V1h2v1h2zM7 5v1H6v1H5v2h1v1h1v1h2v-1h1V9h1V7h-1V6H9V5z',
  sound:
    'M0 6h3V5h1V4h1V3h1V2h2v12H6v-1H5v-1H4v-1H3v-1H0zM10 5h1v1h1v4h-1v1h-1zM12 2h1v1h1v1h1v2h1v4h-1v2h-1v1h-1v1h-1v-2h1v-2h1V6h-1V4h-1z',
  mute: 'M0 6h3V5h1V4h1V3h1V2h2v12H6v-1H5v-1H4v-1H3v-1H0zM10 5h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
  full: 'M1 1h5v2H3v3H1zM10 1h5v5h-2V3h-3zM1 10h2v3h3v2H1zM13 10h2v5h-5v-2h3z',
  exit: 'M4 1h2v5H1V4h3zM10 1h2v3h3v2h-5zM1 10h5v5H4v-3H1zM10 10h5v2h-3v3h-2z',
  close:
    'M2 2h2v1h1v1h1v1h1v1h2V5h1V4h1V3h1V2h2v2h-1v1h-1v1h-1v1h-1v2h1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1H9v-1H7v1H6v1H5v1H4v1H2v-2h1v-1h1v-1h1V9h1V7H5V6H4V5H3V4H2z',
  camera:
    'M0 4h4V3h1V2h6v1h1v1h4v10H0zM6 5v1H5v1H4v3h1v1h1v1h4v-1h1v-1h1V7h-1V6h-1V5zM7 7h2v1h1v1H9v1H7V9H6V8h1z',
  step: 'M3 2h2v1h1v1h2v1h1v1h1v1h2v2h-2v1H9v1H8v1H6v1H5v1H3zM12 2h2v12h-2z',
  save: 'M7 1h2v6h3v2h-1v1h-1v1H9v1H7v-1H6v-1H5V9H4V7h3zM1 10h2v3h10v-3h2v5H1z',
  tools: 'M0 3h3V1h5v2h8v2H8v2H3V5H0zM0 11h8V9h5v2h3v2h-3v2H8v-2H0z',
  clock:
    'M6 0h4v1h2v1h2v2h1v2h1v4h-1v2h-1v2h-2v1h-2v1H6v-1H4v-1H2v-2H1v-2H0V6h1V4h1V2h2V1h2zM5 3v1H4v1H3v6h1v1h1v1h6v-1h1v-1h1V5h-1V4h-1V3zM7 4h2v4h2v2H7z',
  nova: 'M7 0h2v3h1v2h2V3h2V2h1v3h-2v2h3v2h-3v1h-2v1h2v2h1v1h-2v-1h-2v-2H9v5H7v-3H6v-2H5v2H3v1H2v-2h1v-2h2V9H0V7h3V6h2V5H3V3H2V2h2v1h2v2h1zM7 6v1H6v2h1v1h2V9h1V7H9V6z',
  pause: 'M3 2h4v12H3zM9 2h4v12H9z',
  swap: 'M10 1h2v1h1v1h1v1h1v2h-1v1h-1v1h-2V6H2V4h9V3h-1zM6 15H4v-1H3v-1H2v-1H1v-2h1V9h1V8h2v2h9v2H5v1h1z',
  heart:
    'M2 2h4v1h1v1h2V3h1V2h4v1h1v1h1v4h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4v-1H3v-1H2V9H1V8H0V4h1V3h1z',
  dash: 'M1 3h3v1h1v1h1v1h1v1h1v2H7v1H6v1H5v1H4v1H1v-2h1v-1h1V9h1V7H3V6H2V5H1zM8 3h3v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1v1H8v-2h1v-1h1V9h1V7h-1V6H9V5H8z',
  fork: 'M7 0h2v1h1v1h1v2H9v6h1V9h1V8h1V6h-1V5h5v5h-1V9h-2v1h-1v1h-1v1h-1v1H9v3H7v-3H6v-1H5v-1H4v-1H3V9H1v1H0V5h5v1H4v2h1v1h1v1h1V4H5V2h1V1h1z',
  recall: 'M1 3h2v2h1V4h1V3h2V2h5v1h2v2h1v6h-1v2h-2v1H6v-2h5v-1h1V9h1V6h-1V5h-2V4H8v1H6v1H5v1h2v2H1z',
  frost:
    'M7 0h2v2h2v2H9v3h3V5h2v2h2v2h-2v2h-2V9H9v3h2v2H9v2H7v-2H5v-2h2V9H4v2H2V9H0V7h2V5h2v2h3V4H5V2h2zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2z',
  blast:
    'M8 0h2v2h1v2h1v3h1V5h1v2h1v5h-1v2h-2v1h-2v-3H9v-2H8V8H7v3H6v1H5v3H4v-1H2v-2H1V7h1V5h1v2h1v1h1V5h1V4h1V3h1z',
  chain:
    'M8 0h5v2h-1v1h-1v2h-1v1h5v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v1H4v-2h1v-2h1v-2h1V9H2V8h1V7h1V5h1V4h1V3h1V1h1z',
  pierce:
    'M9 1h6v6h-2V5h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v1H5v2H4v1H0v-1h1v-1h1v-1H1v-2h3V9h1V8h1V7h1V6h1V5h1V4h1V3H9zM4 1h2v3H4zM12 10h3v2h-3z',
  ricochet:
    'M7 0h2v3h2v-1h1v-1h1v4h3v1h-1v1h-1v1h-1v2h1v1h1v1h-3v1h-1v1h-1v1h-1v1h-1v-3h-3v1h-1v1h-1v-5h-3v-1h1v-1h1v-1h1v-2h-1v-2h2v1h1v-2h1v-1h1zM7 6h-1v4h4v-4zM7 7h2v2h-2zM9 12h-1v1h1z',
  ember:
    'M12 0h2v1h-1v1h-1v1h-1v1h-1v1h1v-1h1v-1h1v-1h3v1h-1v1h-1v1h-1v1h2v1h-1v1h-1v1h-2v2h-1v2h-1v1h-2v1h-4v-1h-1v-1h-1v-4h1v-2h1v-1h1v-1h1v-1h1v-1h1v-1h2v1h1v-1h1v-1h1zM12 6h-1v1h-1v1h1v-1h1zM6 8h-1v1h-1v1h-1v2h1v1h2v-1h1v-1h1v-2h-1v-1z',
  toxin:
    'M7 0h2v2h-2zM3 1h1v1h-1zM11 1h2v2h-2zM5 3h6v2h-1v1h1v2h1v1h1v1h1v2h1v2h-1v1h-1v1h-10v-1h-1v-1h-1v-2h1v-2h1v-1h1v-1h1v-2h1v-1h-1zM8 5h-1v2h-1v2h-1v1h-1v1h2v-1h1v-1h3v-2h-1v-2zM8 11h-1v1h1zM12 12h-1v1h1zM5 13h-1v1h1z',
  prism:
    'M7 0h2v1h1v1h1v1h1v1h1v1h1v1h1v1h-3v-1h-1v-1h-1v-1h-1v-2h-2v2h-1v1h-1v1h-1v1h-3v-1h1v-1h1v-1h1v-1h1v-1h1v-1h1zM7 4h2v2h1v1h-4v-1h1zM1 8h3v1h1v1h1v1h1v-2h-1v-1h4v1h-1v2h-2v2h2v-2h1v-1h1v-1h1v-1h3v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-1h-1v-1h-1v-1h-1v-1h-1z',
  eclipse:
    'M5 1h4v1H7v2H6v4h1v2h2v1h4v-1h2v1h-1v2h-2v1h-2v1H5v-1H3v-2H2v-2H1V6h1V4h1V3h2zM12 0h1v2h1v1h2v1h-2v1h-1v2h-1V5h-1V4H9V3h2V2h1z',
  orbit:
    'M11 0h4v1h1v4h-1v2h-1v1h-2V6h1V4h1V2h-3zM7 4h2v1h2v2h1v2h-1v2H9v1H7v-1H5V9H4V7h1V5h2zM2 8h2v2H3v2H2v2h3v2H1v-1H0v-4h1V9h1zM5 1h2v2H5zM8 13h2v2H8zM11 11h2v2h-2zM3 3h2v2H3z',
  vortex:
    'M4 1h9v1h2v2H5v1H3v4h1v2h2v1h5v-1h1V8h-1V7H7v2h3v1H6V9H5V6h1V5h7v1h1v1h1v5h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h2z',
  star: 'M7 0h2v4h1v1h1v1h1v1h4v2h-4v1h-1v1h-1v1H9v4H7v-4H6v-1H5v-1H4V9H0V7h4V6h1V5h1V4h1z',
  crown: 'M1 3h2v2h2v2h1V5h1V3h2v2h1v2h1V5h2V3h2v5h-1v3H2V8H1zM2 12h12v2H2z',
  skull: 'M4 2h8v1h2v2h1v6h-2v1h-2v2H9v-2H7v2H5v-2H3v-1H1V5h1V3h2zM4 6v3h3V6zM9 6v3h3V6z',
  check:
    'M1 8h2v1h1v1h2V9h1V8h1V7h1V6h1V5h1V4h1V3h3v2h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H4v-1H3v-1H2v-1H1z',
}
export const icon = (key, cls = '') =>
  `<svg class="icon ${cls}" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path fill-rule="evenodd" d="${shapes[key] || shapes.star}"/></svg>`
