import { serverSettings } from '../server/settings.mjs'

// Allow an explicit deployment URL. Local checks follow the play server's port.
export const previewUrl = process.env.PREVIEW || `http://127.0.0.1:${serverSettings().port}/`
