import heroes from '../art/motion/heroes.json' with { type: 'json' }
import bosses from '../art/motion/bosses.json' with { type: 'json' }
import effects from '../art/motion/effects.json' with { type: 'json' }

// Keys shared with Moonwell replace the original strip and its timing together.
export const motionClips = { ...heroes, ...bosses, ...effects }
