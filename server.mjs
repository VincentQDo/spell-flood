// Change port and LAN access in server.config.json, then restart this server.
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { serverSettings } from './server/settings.mjs'
import { createGameServer } from './server/static-site.mjs'

const help = `Spell Flood · local game server

  node server.mjs                    Use server.config.json
  node server.mjs --lan              Allow other devices on your network
  node server.mjs --lan --port 4000  Share on port 4000 for this run
  node server.mjs --local            Allow only this computer

Port priority: --port (or -p), PORT environment variable, server.config.json.
Only use --lan on a trusted network. Press Ctrl+C to stop.`

function showAddresses(port, lan) {
  console.log(`This computer    http://localhost:${port}/`)
  if (lan) {
    let found = false
    for (const [name, addresses] of Object.entries(networkInterfaces())) {
      for (const { address, family, internal } of addresses) {
        if (family !== 'IPv4' || internal) continue
        console.log(`Phone (${name})    http://${address}:${port}/`)
        found = true
      }
    }
    if (!found) console.log('No network address found. Connect to Wi-Fi or Ethernet and restart.')
    else
      console.log(
        'Use the Wi-Fi or Ethernet address on your phone. Anyone who can reach this port can play.',
      )
  } else {
    console.log('Local only. For phone play, restart with node server.mjs --lan')
  }
  console.log('Press Ctrl+C to stop.')
}

function start(args) {
  const { port, lan, host } = serverSettings(args)
  const site = fileURLToPath(new URL('./dist/', import.meta.url))
  const server = createGameServer(site)
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE' || error.code === 'EACCES') {
      const reason = error.code === 'EADDRINUSE' ? 'is already in use' : 'requires permission'
      console.error(
        `Port ${port} ${reason}. Change "port" in server.config.json or run with --port ${port === 4000 ? 4001 : 4000}.`,
      )
    } else {
      console.error(error.message)
    }
    process.exitCode = 1
  })
  server.listen(port, host, () => showAddresses(server.address().port, lan))
}

const args = process.argv.slice(2)
if (args.includes('--help') || args.includes('-h')) {
  console.log(help)
} else {
  try {
    start(args)
  } catch (error) {
    console.error(error.message)
    console.error('Run node server.mjs --help for examples.')
    process.exitCode = 1
  }
}
