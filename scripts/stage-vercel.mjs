// Use a new staging directory so git metadata, source, local credentials and
// previous build output cannot ride along with the public static files.
import { copyFile, cp, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { verifyDeployment } from './verify-deployment.mjs'

const [destination, ...rest] = process.argv.slice(2)
if (!destination || rest.length) throw new Error('Supply one new staging directory')
await verifyDeployment()
await mkdir(destination)
const output = join(destination, '.vercel', 'output')
await mkdir(output, { recursive: true })
await copyFile('ops/vercel/config.json', join(output, 'config.json'))
const root = join(output, 'static')
await cp('dist', root, { recursive: true })
const { count, revision } = await verifyDeployment({ root })
console.log('Staged', count, 'public files for Vercel · cache', revision)
