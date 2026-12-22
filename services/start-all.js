/**
 * Launches all 4 Node.js + Express microservices concurrently for local development:
 *  - api-gateway (:8000)
 *  - paper-service (:8001)
 *  - embedding-search-service (:8002)
 *  - rag-research-service (:8003)
 */

import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const services = [
  { name: 'auth-service', cwd: path.join(__dirname, 'auth-service'), script: 'server.js' },
  { name: 'paper-service', cwd: path.join(__dirname, 'paper-service'), script: 'server.js' },
  {
    name: 'embedding-search-service',
    cwd: path.join(__dirname, 'embedding-search-service'),
    script: 'server.js',
  },
  {
    name: 'rag-research-service',
    cwd: path.join(__dirname, 'rag-research-service'),
    script: 'server.js',
  },
  { name: 'api-gateway', cwd: path.join(__dirname, 'api-gateway'), script: 'server.js' },
]

const children = []

for (const svc of services) {
  const child = spawn(process.execPath, [svc.script], {
    cwd: svc.cwd,
    env: process.env,
    stdio: 'inherit',
  })
  child.on('exit', (code, signal) => {
    console.log(`[supervisor] ${svc.name} exited (code=${code}, signal=${signal})`)
  })
  children.push(child)
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM')
    }
  }
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
