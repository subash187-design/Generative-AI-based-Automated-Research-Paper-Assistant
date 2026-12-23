/**
 * Launches all 5 Node.js + Express microservices concurrently:
 *  - auth-service (:8004)
 *  - paper-service (:8001)
 *  - embedding-search-service (:8002)
 *  - rag-research-service (:8003)
 *  - api-gateway (:8000 or Render $PORT)
 *
 * On memory-constrained PaaS hosts (e.g. Render Free 512 MB, where RENDER=true)
 * or when SINGLE_PROCESS=true, runs all 5 Express services on their HTTP ports
 * inside a single Node.js process to avoid 5x duplicated V8 memory overhead.
 */

import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getDb, settings } from '@research-assistant/shared'
import { createGatewayApp } from './api-gateway/app.js'
import { createAuthApp } from './auth-service/app.js'
import { createEmbeddingSearchApp } from './embedding-search-service/app.js'
import { createPaperApp } from './paper-service/app.js'
import { createRagResearchApp } from './rag-research-service/app.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const useSingleProcess =
  process.env.RENDER === 'true' || process.env.SINGLE_PROCESS === 'true'

const servers = []
const children = []

async function startSingleProcess() {
  console.log('[supervisor] Starting microservices in low-memory single-process HTTP mode...')
  await getDb()

  const internalHost = '127.0.0.1'
  const bindings = [
    { name: 'auth-service', port: settings.AUTH_SERVICE_PORT, host: internalHost, app: createAuthApp() },
    { name: 'paper-service', port: settings.PAPER_SERVICE_PORT, host: internalHost, app: createPaperApp() },
    {
      name: 'embedding-search-service',
      port: settings.EMBEDDING_SERVICE_PORT,
      host: internalHost,
      app: createEmbeddingSearchApp(),
    },
    {
      name: 'rag-research-service',
      port: settings.RAG_SERVICE_PORT,
      host: internalHost,
      app: createRagResearchApp(),
    },
    {
      name: 'api-gateway',
      port: settings.GATEWAY_PORT,
      host: settings.HOST,
      app: createGatewayApp(),
    },
  ]

  for (const svc of bindings) {
    await new Promise((resolve, reject) => {
      const server = svc.app.listen(svc.port, svc.host, () => {
        console.log(`[${svc.name}] Listening on http://${svc.host}:${svc.port}`)
        resolve()
      })
      server.on('error', reject)
      servers.push(server)
    })
  }
}

function startMultiProcess() {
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
}

function shutdown() {
  for (const server of servers) {
    server.close()
  }
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM')
    }
  }
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

if (useSingleProcess) {
  startSingleProcess().catch((err) => {
    console.error('[supervisor] Fatal startup error:', err)
    process.exit(1)
  })
} else {
  startMultiProcess()
}
