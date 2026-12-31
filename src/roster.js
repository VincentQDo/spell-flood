import { heroPortrait } from './heroArt.js'
import './roster.css'

export function portrait(id, asset, cls = '', weapon, looks) {
  if (typeof document !== 'undefined')
    return `<i aria-hidden="true" class="avatar ${cls}" style="animation:none;background:center/contain no-repeat url('${heroPortrait(id, weapon, looks)}')"></i>`
  return `<i aria-hidden="true" class="avatar ${cls}" style="background-image:url('${asset('sprites/' + id + '.png')}')"></i>`
}
