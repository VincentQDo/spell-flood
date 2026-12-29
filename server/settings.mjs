// Edit server.config.json in the project root to change the saved defaults.
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const configFile = new URL('../server.config.json', import.meta.url)

function readConfig() {
  try {
    // Some Windows editors save UTF-8 JSON with a byte order mark.
    return JSON.parse(readFileSync(configFile, 'utf8').replace(/^\uFEFF/, ''))
  } catch (error) {
    throw new Error(`Cannot read server.config.json. ${error.message}`)
  }
}

function checkedPort(value, source) {
  const port = Number(value)
  // Existing test runners use PORT=0 to let the operating system choose.
  if (source === 'PORT' && value === '0') return 0
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(`${source} must be a whole number from 1 to 65535.`)
  }
  return port
}

export function serverSettings(args = [], env = process.env, config = readConfig()) {
  const { values } = parseArgs({
    args,
    options: {
      port: { type: 'string', short: 'p' },
      lan: { type: 'boolean' },
      local: { type: 'boolean' },
    },
  })
  if (values.lan && values.local) throw new Error('Choose either --lan or --local.')
  if (typeof config?.lan !== 'boolean' || !Number.isInteger(config.port)) {
    throw new Error('In server.config.json use a numeric "port" and set "lan" to true or false.')
  }

  let port = checkedPort(config.port, 'The port in server.config.json')
  if (values.port !== undefined) port = checkedPort(values.port, '--port')
  else if (env.PORT) port = checkedPort(env.PORT, 'PORT')

  const lan = values.local ? false : (values.lan ?? config.lan)
  return { port, lan, host: lan ? '0.0.0.0' : '127.0.0.1' }
}
