import express from 'express'
import {
  AppError,
  checkDbHealth,
  isValidUuid,
  requireAuth,
  searchVectorChunks,
  sendError,
  settings,
} from '@research-assistant/shared'
import {
  generateQueryEmbedding,
  processPaperEmbeddings,
} from './embeddingEngine.js'

export function createEmbeddingSearchApp({ customEmbedder = null } = {}) {
  const app = express()
  app.use(express.json({ limit: '2mb' }))

  app.get('/health', async (_req, res) => {
    try {
      const dialect = await checkDbHealth()
      res.json({ status: 'ok', service: 'embedding-search-service', db: dialect })
    } catch {
      res.status(503).json({
        status: 'error',
        service: 'embedding-search-service',
        detail: 'Database unavailable',
      })
    }
  })

  // Internal RPC endpoint: embed pending chunks for a paper
  app.post('/internal/embed-paper/:paperId', async (req, res) => {
    const { paperId } = req.params
    if (!isValidUuid(paperId)) {
      return sendError(res, 400, `Invalid paper ID format: '${paperId}'. Expected standard UUID.`)
    }
    try {
      const { processedChunks, totalChunks, status } = await processPaperEmbeddings(
        paperId,
        settings.EMBEDDING_BATCH_SIZE,
        customEmbedder
      )
      return res.json({
        message: `Successfully processed ${processedChunks} chunk embeddings.`,
        paper_id: paperId,
        status,
        processed_chunks: processedChunks,
        total_chunks: totalChunks,
      })
    } catch (err) {
      if (err instanceof AppError) {
        return sendError(res, err.statusCode, err.message)
      }
      console.error(`[embedding-search-service] embed-paper failed for ${paperId}:`, err)
      return sendError(res, 500, `Failed to generate embeddings for paper: ${err.message}`)
    }
  })

  // Internal RPC endpoint: embed a single query string
  app.post('/internal/embed-query', async (req, res) => {
    const query = req.body?.query
    if (typeof query !== 'string' || !query.trim()) {
      return sendError(res, 400, 'Search query cannot be empty.')
    }
    try {
      const vector = await generateQueryEmbedding(query, customEmbedder)
      return res.json({ vector, dimension: vector.length })
    } catch (err) {
      if (err instanceof AppError) {
        return sendError(res, err.statusCode, err.message)
      }
      console.error('[embedding-search-service] embed-query failed:', err)
      return sendError(res, 500, 'Failed to generate embedding vector for query.')
    }
  })

  // Public semantic vector search endpoint
  app.post('/api/search', requireAuth, async (req, res) => {
    const { query, top_k = settings.DEFAULT_SEARCH_TOP_K, paper_ids = null } = req.body || {}

    if (typeof query !== 'string' || !query.trim()) {
      return sendError(res, 422, 'Query must be a non-empty string.')
    }
    if (query.length > 1000) {
      return sendError(res, 422, 'Query exceeds maximum length of 1000 characters.')
    }
    const parsedTopK = Number(top_k)
    if (!Number.isInteger(parsedTopK) || parsedTopK < 1 || parsedTopK > settings.MAX_SEARCH_TOP_K) {
      return sendError(
        res,
        422,
        `top_k must be an integer between 1 and ${settings.MAX_SEARCH_TOP_K}.`
      )
    }

    let validPaperIds = null
    if (paper_ids !== null && paper_ids !== undefined) {
      if (!Array.isArray(paper_ids)) {
        return sendError(res, 422, 'paper_ids must be an array of UUIDs.')
      }
      for (const pid of paper_ids) {
        if (!isValidUuid(pid)) {
          return sendError(res, 422, `Invalid paper UUID in paper_ids: '${pid}'`)
        }
      }
      if (paper_ids.length > 0) {
        validPaperIds = paper_ids
      }
    }

    try {
      const queryVector = await generateQueryEmbedding(query, customEmbedder)
      const results = await searchVectorChunks(queryVector, parsedTopK, validPaperIds, req.user.id)
      return res.json({
        query,
        total_results: results.length,
        results,
      })
    } catch (err) {
      if (err instanceof AppError) {
        return sendError(res, err.statusCode, err.message)
      }
      console.error('[embedding-search-service] /api/search error:', err)
      return sendError(res, 500, 'An unexpected error occurred during semantic search.')
    }
  })

  return app
}
