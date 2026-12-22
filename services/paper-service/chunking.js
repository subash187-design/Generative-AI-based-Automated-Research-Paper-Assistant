import crypto from 'node:crypto'
import { settings } from '@research-assistant/shared'

export function chunkText(
  text,
  chunkSize = settings.CHUNK_SIZE,
  chunkOverlap = settings.CHUNK_OVERLAP
) {
  if (chunkSize <= 0) {
    throw new Error('chunk_size must be a positive integer.')
  }
  if (chunkOverlap < 0) {
    throw new Error('chunk_overlap cannot be negative.')
  }
  if (chunkOverlap >= chunkSize) {
    throw new Error('chunk_overlap must be strictly less than chunk_size.')
  }

  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  if (words.length <= chunkSize) return [words.join(' ')]

  const chunks = []
  const step = chunkSize - chunkOverlap
  for (let i = 0; i < words.length; i += step) {
    const slice = words.slice(i, i + chunkSize)
    if (slice.length > 0) {
      chunks.push(slice.join(' '))
    }
    if (i + chunkSize >= words.length) break
  }
  return chunks
}

/**
 * Generate per-page overlapping chunks while preserving exact 1-based page attribution.
 */
export function chunkDocumentPages(
  pages,
  chunkSize = settings.CHUNK_SIZE,
  chunkOverlap = settings.CHUNK_OVERLAP
) {
  const allChunks = []
  let currentChunkIndex = 0

  for (const { pageNumber, text } of pages) {
    const pageChunks = chunkText(text, chunkSize, chunkOverlap)
    for (const chunkStr of pageChunks) {
      allChunks.push({
        id: crypto.randomUUID(),
        chunk_index: currentChunkIndex,
        page_number: pageNumber,
        text: chunkStr,
      })
      currentChunkIndex += 1
    }
  }
  return allChunks
}
