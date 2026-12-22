import express from 'express'
import {
  AppError,
  checkDbHealth,
  isValidUuid,
  requireAuth,
  sendError,
  settings,
} from '@research-assistant/shared'
import { answerQuestion } from './ragEngine.js'
import {
  analyzePaper,
  comparePapers,
  identifyResearchGaps,
  summarizePaper,
} from './researchEngine.js'

export function createRagResearchApp({
  embeddingServiceUrl = settings.EMBEDDING_SERVICE_URL,
  llmClient = null,
} = {}) {
  const app = express()
  app.use(express.json({ limit: '2mb' }))

  app.get('/health', async (_req, res) => {
    try {
      const dialect = await checkDbHealth()
      res.json({ status: 'ok', service: 'rag-research-service', db: dialect })
    } catch {
      res.status(503).json({
        status: 'error',
        service: 'rag-research-service',
        detail: 'Database unavailable',
      })
    }
  })

  // POST /api/chat/ask
  app.post('/api/chat/ask', requireAuth, async (req, res) => {
    const { question, paper_ids = null, top_k = settings.DEFAULT_SEARCH_TOP_K } = req.body || {}

    if (typeof question !== 'string' || !question.trim()) {
      return sendError(res, 400, 'Question cannot be empty or whitespace.')
    }
    if (question.length > 1000) {
      return sendError(res, 422, 'Question exceeds maximum length of 1000 characters.')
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
        return sendError(res, 422, 'paper_ids must be a list of UUIDs.')
      }
      for (const pid of paper_ids) {
        if (!isValidUuid(pid)) {
          return sendError(res, 422, `Invalid paper UUID: '${pid}'.`)
        }
      }
      if (paper_ids.length > 0) validPaperIds = paper_ids
    }

    try {
      const response = await answerQuestion({
        question,
        paperIds: validPaperIds,
        topK: parsedTopK,
        userId: req.user.id,
        authToken: req.authToken,
        embeddingServiceUrl,
        llmClient,
      })
      return res.json(response)
    } catch (err) {
      if (err instanceof AppError) {
        return sendError(res, err.statusCode, err.message)
      }
      console.error('[rag-research-service] /api/chat/ask error:', err)
      return sendError(res, 500, 'An unexpected error occurred while generating the answer.')
    }
  })

  // POST /api/research/summarize
  app.post('/api/research/summarize', requireAuth, async (req, res) => {
    const { paper_id, detail_level = 'standard' } = req.body || {}
    if (!isValidUuid(paper_id)) {
      return sendError(res, 422, `Invalid paper_id UUID: '${paper_id}'.`)
    }
    try {
      const result = await summarizePaper({
        paperId: paper_id,
        detailLevel: detail_level,
        userId: req.user.id,
        llmClient,
      })
      return res.json(result)
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err.statusCode, err.message)
      console.error('[rag-research-service] /summarize error:', err)
      return sendError(res, 500, 'An unexpected error occurred during paper summarization.')
    }
  })

  // POST /api/research/compare
  app.post('/api/research/compare', requireAuth, async (req, res) => {
    const { paper_ids, criteria = null } = req.body || {}
    if (!Array.isArray(paper_ids)) {
      return sendError(res, 422, 'paper_ids must be an array of paper UUIDs.')
    }
    for (const pid of paper_ids) {
      if (!isValidUuid(pid)) {
        return sendError(res, 422, `Invalid paper UUID in paper_ids: '${pid}'.`)
      }
    }
    try {
      const result = await comparePapers({
        paperIds: paper_ids,
        criteria,
        userId: req.user.id,
        llmClient,
      })
      return res.json(result)
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err.statusCode, err.message)
      console.error('[rag-research-service] /compare error:', err)
      return sendError(res, 500, 'An unexpected error occurred during multi-paper comparison.')
    }
  })

  // POST /api/research/analyze
  app.post('/api/research/analyze', requireAuth, async (req, res) => {
    const { paper_id, analysis_type } = req.body || {}
    if (!isValidUuid(paper_id)) {
      return sendError(res, 422, `Invalid paper_id UUID: '${paper_id}'.`)
    }
    try {
      const result = await analyzePaper({
        paperId: paper_id,
        analysisType: analysis_type,
        userId: req.user.id,
        llmClient,
      })
      return res.json(result)
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err.statusCode, err.message)
      console.error('[rag-research-service] /analyze error:', err)
      return sendError(res, 500, 'An unexpected error occurred during paper analysis.')
    }
  })

  // POST /api/research/gaps
  app.post('/api/research/gaps', requireAuth, async (req, res) => {
    const { paper_ids, focus_areas = null } = req.body || {}
    if (!Array.isArray(paper_ids)) {
      return sendError(res, 422, 'paper_ids must be an array of paper UUIDs.')
    }
    for (const pid of paper_ids) {
      if (!isValidUuid(pid)) {
        return sendError(res, 422, `Invalid paper UUID in paper_ids: '${pid}'.`)
      }
    }
    try {
      const result = await identifyResearchGaps({
        paperIds: paper_ids,
        focusAreas: focus_areas,
        userId: req.user.id,
        llmClient,
      })
      return res.json(result)
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err.statusCode, err.message)
      console.error('[rag-research-service] /gaps error:', err)
      return sendError(res, 500, 'An unexpected error occurred during research gap analysis.')
    }
  })

  return app
}
