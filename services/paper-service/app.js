import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import express from 'express'
import multer from 'multer'
import {
  AppError,
  checkDbHealth,
  createPaperWithChunks,
  deletePaperById,
  getPaperById,
  getPaperChunksPaginated,
  isValidUuid,
  listPapers,
  requireAuth,
  sendError,
  settings,
} from '@research-assistant/shared'
import { chunkDocumentPages } from './chunking.js'
import { extractPagesFromPdf, validatePdfBuffer } from './pdfParser.js'

export function createPaperApp({
  embeddingServiceUrl = settings.EMBEDDING_SERVICE_URL,
  uploadDir = settings.UPLOAD_DIR,
} = {}) {
  const app = express()
  app.use(express.json())

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: settings.MAX_FILE_SIZE_BYTES },
  })

  app.get('/health', async (_req, res) => {
    try {
      const dialect = await checkDbHealth()
      res.json({ status: 'ok', service: 'paper-service', db: dialect })
    } catch {
      res.status(503).json({ status: 'error', service: 'paper-service', detail: 'Database unavailable' })
    }
  })

  // POST /api/papers/ingest
  app.post('/api/papers/ingest', requireAuth, (req, res) => {
    upload.single('file')(req, res, async (multerErr) => {
      if (multerErr) {
        if (multerErr.code === 'LIMIT_FILE_SIZE') {
          return sendError(
            res,
            413,
            `File size exceeds the maximum limit of ${Math.floor(settings.MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB.`
          )
        }
        return sendError(res, 400, multerErr.message || 'Upload failed.')
      }

      if (!req.file) {
        return sendError(res, 422, 'Missing PDF file upload.')
      }

      let savedFilePath = null
      try {
        const safeOriginalFilename = path.basename(req.file.originalname || 'unknown.pdf')
        validatePdfBuffer(req.file.buffer, safeOriginalFilename)

        const extraction = await extractPagesFromPdf(req.file.buffer)
        const textChunks = chunkDocumentPages(extraction.pages)

        const paperId = crypto.randomUUID()
        const storedFilename = `${paperId}.pdf`
        await fs.mkdir(uploadDir, { recursive: true })
        savedFilePath = path.join(uploadDir, storedFilename)
        await fs.writeFile(savedFilePath, req.file.buffer)

        let savedPaper
        try {
          savedPaper = await createPaperWithChunks(
            {
              id: paperId,
              user_id: req.user.id,
              original_filename: safeOriginalFilename,
              stored_filename: storedFilename,
              title: null,
              page_count: extraction.pageCount,
              extracted_page_count: extraction.extractedPageCount,
              file_size_bytes: req.file.buffer.length,
            },
            textChunks
          )
        } catch (dbErr) {
          if (savedFilePath) {
            await fs.unlink(savedFilePath).catch(() => {})
          }
          console.error('[paper-service] DB persist failed:', dbErr)
          return sendError(res, 500, 'Database error: Failed to persist paper metadata and chunks.')
        }

        // Trigger async-safe embedding generation on Embedding Microservice
        let embeddingStatus = savedPaper.embedding_status || 'pending'
        try {
          const embedRes = await fetch(`${embeddingServiceUrl}/internal/embed-paper/${paperId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(45000),
          })
          if (embedRes.ok) {
            const embedData = await embedRes.json()
            embeddingStatus = embedData.status || 'completed'
          } else {
            const refreshed = await getPaperById(paperId)
            embeddingStatus = refreshed?.embedding_status || 'failed'
          }
        } catch (embErr) {
          console.warn(
            `[paper-service] Embedding service call failed for ${paperId} (chunks preserved):`,
            embErr.message
          )
          const refreshed = await getPaperById(paperId).catch(() => null)
          embeddingStatus = refreshed?.embedding_status || 'pending'
        }

        return res.status(201).json({
          paper_id: paperId,
          original_filename: safeOriginalFilename,
          page_count: extraction.pageCount,
          extracted_page_count: extraction.extractedPageCount,
          chunk_count: textChunks.length,
          storage_status: 'saved successfully',
          embedding_status: embeddingStatus,
          chunks_preview: textChunks.slice(0, settings.PREVIEW_CHUNKS).map((c) => ({
            chunk_index: c.chunk_index,
            page_number: c.page_number,
            text: c.text,
          })),
        })
      } catch (err) {
        if (savedFilePath) {
          await fs.unlink(savedFilePath).catch(() => {})
        }
        if (err instanceof AppError) {
          return sendError(res, err.statusCode, err.message)
        }
        console.error('[paper-service] Unexpected ingestion error:', err)
        return sendError(res, 500, 'An unexpected error occurred while processing the research paper.')
      }
    })
  })

  // GET /api/papers
  app.get('/api/papers', requireAuth, async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || '20', 10) || 20))
    const offset = Math.max(0, Number.parseInt(req.query.offset || '0', 10) || 0)
    try {
      const data = await listPapers(limit, offset, req.user.id)
      return res.json(data)
    } catch (err) {
      console.error('[paper-service] listPapers error:', err)
      return sendError(res, 500, 'Database error: Failed to retrieve paper list.')
    }
  })

  // GET /api/papers/:paperId
  app.get('/api/papers/:paperId', requireAuth, async (req, res) => {
    const { paperId } = req.params
    if (!isValidUuid(paperId)) {
      return sendError(res, 400, `Invalid paper ID format: '${paperId}'. Expected standard UUID.`)
    }
    try {
      const paper = await getPaperById(paperId, req.user.id)
      if (!paper) {
        return sendError(res, 404, `Paper with ID '${paperId}' not found.`)
      }
      return res.json(paper)
    } catch (err) {
      console.error('[paper-service] getPaper error:', err)
      return sendError(res, 500, 'Database error: Failed to retrieve paper metadata.')
    }
  })

  // GET /api/papers/:paperId/chunks
  app.get('/api/papers/:paperId/chunks', requireAuth, async (req, res) => {
    const { paperId } = req.params
    if (!isValidUuid(paperId)) {
      return sendError(res, 400, `Invalid paper ID format: '${paperId}'. Expected standard UUID.`)
    }
    const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit || '50', 10) || 50))
    const offset = Math.max(0, Number.parseInt(req.query.offset || '0', 10) || 0)
    try {
      const paper = await getPaperById(paperId, req.user.id)
      if (!paper) {
        return sendError(res, 404, `Paper with ID '${paperId}' not found.`)
      }
      const chunks = await getPaperChunksPaginated(paperId, limit, offset)
      return res.json(chunks)
    } catch (err) {
      console.error('[paper-service] getPaperChunks error:', err)
      return sendError(res, 500, 'Database error: Failed to retrieve paper chunks.')
    }
  })

  // DELETE /api/papers/:paperId
  app.delete('/api/papers/:paperId', requireAuth, async (req, res) => {
    const { paperId } = req.params
    if (!isValidUuid(paperId)) {
      return sendError(res, 400, `Invalid paper ID format: '${paperId}'. Expected standard UUID.`)
    }
    try {
      const deleted = await deletePaperById(paperId, req.user.id)
      if (!deleted) {
        return sendError(res, 404, `Paper with ID '${paperId}' not found.`)
      }
      const filePath = path.join(uploadDir, deleted.stored_filename)
      await fs.unlink(filePath).catch(() => {})
      return res.json({
        message: `Paper '${deleted.original_filename}' and its ${deleted.chunk_count} chunks deleted successfully.`,
        paper_id: paperId,
      })
    } catch (err) {
      console.error('[paper-service] deletePaper error:', err)
      return sendError(res, 500, 'Database error: Failed to delete paper.')
    }
  })

  // POST /api/papers/:paperId/embed
  app.post('/api/papers/:paperId/embed', requireAuth, async (req, res) => {
    const { paperId } = req.params
    if (!isValidUuid(paperId)) {
      return sendError(res, 400, `Invalid paper ID format: '${paperId}'. Expected standard UUID.`)
    }
    try {
      const paper = await getPaperById(paperId, req.user.id)
      if (!paper) {
        return sendError(res, 404, `Paper with ID '${paperId}' not found.`)
      }
      const embedRes = await fetch(`${embeddingServiceUrl}/internal/embed-paper/${paperId}`, {
        method: 'POST',
      })
      const payload = await embedRes.json()
      return res.status(embedRes.status).json(payload)
    } catch (err) {
      console.error('[paper-service] embed retry error:', err)
      return sendError(res, 503, 'Embedding microservice unavailable.')
    }
  })

  return app
}
