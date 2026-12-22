import crypto from 'node:crypto'
import http from 'node:http'
import https from 'node:https'
import cors from 'cors'
import express from 'express'
import { requireAuth, settings } from '@research-assistant/shared'

function proxyRequest(targetBaseUrl, req, res) {
  const targetUrl = new URL(req.originalUrl, targetBaseUrl)
  const transport = targetUrl.protocol === 'https:' ? https : http

  const headers = { ...req.headers }
  headers.host = targetUrl.host
  headers['x-request-id'] = req.requestId

  const proxyReq = transport.request(
    {
      protocol: targetUrl.protocol,
      hostname: targetUrl.hostname,
      port: targetUrl.port,
      path: `${targetUrl.pathname}${targetUrl.search}`,
      method: req.method,
      headers,
      timeout: 120000,
    },
    (proxyRes) => {
      res.status(proxyRes.statusCode || 502)
      for (const [key, value] of Object.entries(proxyRes.headers)) {
        if (value !== undefined && key.toLowerCase() !== 'transfer-encoding') {
          res.setHeader(key, value)
        }
      }
      proxyRes.pipe(res)
    }
  )

  proxyReq.on('timeout', () => {
    proxyReq.destroy()
    if (!res.headersSent) {
      res.status(504).json({ detail: 'Downstream microservice timed out.' })
    }
  })

  proxyReq.on('error', (err) => {
    console.error(`[api-gateway] Proxy error to ${targetBaseUrl}:`, err.message)
    if (!res.headersSent) {
      res.status(503).json({
        detail: `Downstream microservice at ${targetBaseUrl} is unavailable.`,
      })
    }
  })

  req.pipe(proxyReq)
}

async function probeService(name, url) {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) })
    const data = await res.json().catch(() => ({}))
    return { name, healthy: res.ok, ...data }
  } catch (err) {
    return { name, healthy: false, detail: err.message }
  }
}

export function createGatewayApp({
  authServiceUrl = settings.AUTH_SERVICE_URL,
  paperServiceUrl = settings.PAPER_SERVICE_URL,
  embeddingServiceUrl = settings.EMBEDDING_SERVICE_URL,
  ragServiceUrl = settings.RAG_SERVICE_URL,
} = {}) {
  const app = express()

  app.use(
    cors({
      origin: settings.CORS_ORIGINS,
      credentials: true,
    })
  )

  app.use((req, res, next) => {
    const reqId = req.headers['x-request-id'] || crypto.randomUUID()
    req.requestId = reqId
    res.setHeader('X-Request-Id', reqId)
    next()
  })

  app.get('/', (_req, res) => {
    res.json({
      message: 'Research Paper Assistant API Gateway (Node.js + Express Microservices)',
      app: settings.PROJECT_NAME,
      version: settings.VERSION,
      status: 'running',
      services: {
        auth_service: authServiceUrl,
        paper_service: paperServiceUrl,
        embedding_search_service: embeddingServiceUrl,
        rag_research_service: ragServiceUrl,
      },
    })
  })

  app.get('/health', async (_req, res) => {
    const checks = await Promise.all([
      probeService('auth-service', authServiceUrl),
      probeService('paper-service', paperServiceUrl),
      probeService('embedding-search-service', embeddingServiceUrl),
      probeService('rag-research-service', ragServiceUrl),
    ])
    const allHealthy = checks.every((c) => c.healthy)
    res.status(allHealthy ? 200 : 503).json({
      status: allHealthy ? 'ok' : 'degraded',
      gateway: 'api-gateway',
      services: checks,
    })
  })

  // Route /api/auth* -> Auth Service (:8004) (public login/register; /me validates inside auth-service)
  app.use('/api/auth', (req, res) => proxyRequest(authServiceUrl, req, res))

  // Route /api/papers* -> Paper & Ingestion Service (:8001)
  app.use('/api/papers', requireAuth, (req, res) => proxyRequest(paperServiceUrl, req, res))

  // Route /api/search -> Embedding & Vector Search Service (:8002)
  app.use('/api/search', requireAuth, (req, res) => proxyRequest(embeddingServiceUrl, req, res))

  // Route /api/chat* and /api/research* -> RAG & Research Intelligence Service (:8003)
  app.use('/api/chat', requireAuth, (req, res) => proxyRequest(ragServiceUrl, req, res))
  app.use('/api/research', requireAuth, (req, res) => proxyRequest(ragServiceUrl, req, res))

  app.use((_req, res) => {
    res.status(404).json({ detail: 'Route not found on API Gateway.' })
  })

  return app
}
