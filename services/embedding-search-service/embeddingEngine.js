import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  AppError,
  getPaperById,
  getPendingChunks,
  refreshPaperEmbeddingStatus,
  saveChunkEmbeddingBatch,
  settings,
} from '@research-assistant/shared'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function findNodeModulesDir() {
  const candidates = [
    path.resolve(__dirname, 'node_modules'),
    path.resolve(__dirname, '../node_modules'),
    path.resolve(process.cwd(), 'node_modules'),
  ]
  return candidates.find((dir) => fs.existsSync(dir)) || candidates[1]
}

async function loadTransformersExtractor(modelName) {
  const dtype = process.env.EMBEDDING_DTYPE || 'q8'
  let pipelineOptions = { dtype }
  let transformersMod

  try {
    transformersMod = await import('@huggingface/transformers')
    transformersMod.env.allowLocalModels = true
  } catch (nativeErr) {
    // Windows systems without the VC++ redistributable fail to dlopen onnxruntime-node.
    // Fall back to the pure-CPU WASM runtime bundled via onnxruntime-web.
    console.warn(
      `[embedding-search-service] Native ONNX load failed (${nativeErr.code || nativeErr.message}); switching to CPU WASM backend.`
    )
    const nodeModulesDir = findNodeModulesDir()
    const wasmDir =
      pathToFileURL(path.join(nodeModulesDir, 'onnxruntime-web', 'dist')).href + '/'
    const webBundleUrl = pathToFileURL(
      path.join(nodeModulesDir, '@huggingface', 'transformers', 'dist', 'transformers.web.js')
    ).href

    const ortWebMod = await import('onnxruntime-web')
    const ortWeb = ortWebMod.default ?? ortWebMod
    ortWeb.env.wasm.wasmPaths = wasmDir
    ortWeb.env.wasm.numThreads = 1
    globalThis[Symbol.for('onnxruntime')] = ortWeb

    transformersMod = await import(webBundleUrl)
    transformersMod.env.allowLocalModels = false
    if (transformersMod.env.backends?.onnx?.wasm) {
      transformersMod.env.backends.onnx.wasm.wasmPaths = wasmDir
      transformersMod.env.backends.onnx.wasm.numThreads = 1
    }
    pipelineOptions = { dtype, device: 'auto' }
  }

  return transformersMod.pipeline('feature-extraction', modelName, pipelineOptions)
}

export class EmbeddingModelError extends AppError {
  constructor(message = 'Embedding service unavailable.') {
    super(message, 503)
  }
}

let cachedExtractorPromise = null

export function resetEmbeddingCacheForTests() {
  cachedExtractorPromise = null
}

function deterministicMockVector(text, dim = settings.EMBEDDING_DIMENSION) {
  // Deterministic keyword-aware L2-normalized unit vector for offline unit tests
  const vec = new Array(dim).fill(0)
  const tokens = String(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

  for (const token of tokens) {
    let h = 2166136261
    for (let i = 0; i < token.length; i += 1) {
      h ^= token.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    const bucket = Math.abs(h) % dim
    const sign = (h & 1) === 0 ? 1.0 : -1.0
    vec[bucket] += sign
  }

  let normSq = 0
  for (let i = 0; i < dim; i += 1) {
    normSq += vec[i] * vec[i]
  }
  const norm = Math.sqrt(normSq)
  if (norm === 0) {
    vec[0] = 1.0
    return vec
  }
  return vec.map((v) => v / norm)
}

export async function getEmbeddingPipeline() {
  if (process.env.MOCK_EMBEDDINGS === 'true') {
    return async (batchTexts) =>
      batchTexts.map((t) => deterministicMockVector(t, settings.EMBEDDING_DIMENSION))
  }

  if (!cachedExtractorPromise) {
    cachedExtractorPromise = (async () => {
      try {
        console.log(
          `[embedding-search-service] Loading CPU embedding model '${settings.EMBEDDING_MODEL_NAME}'...`
        )
        const extractor = await loadTransformersExtractor(settings.EMBEDDING_MODEL_NAME)
        return async (batchTexts) => {
          const output = await extractor(batchTexts, {
            pooling: 'mean',
            normalize: true,
          })
          const rows = output.tolist()
          return rows.map((row) => row.map((v) => Number(v)))
        }
      } catch (err) {
        cachedExtractorPromise = null
        console.error('[embedding-search-service] Failed to initialize model:', err)
        throw new EmbeddingModelError(
          `Failed to initialize embedding model '${settings.EMBEDDING_MODEL_NAME}'. Ensure @huggingface/transformers is installed and initial model download succeeded.`
        )
      }
    })()
  }
  return cachedExtractorPromise
}

export function validateVector(vector, expectedDim = settings.EMBEDDING_DIMENSION) {
  if (!Array.isArray(vector) || vector.length !== expectedDim) {
    throw new Error(
      `Embedding vector dimension mismatch: expected ${expectedDim}, got ${Array.isArray(vector) ? vector.length : typeof vector}.`
    )
  }
  for (const val of vector) {
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new Error(`Embedding vector contains non-finite value: ${val}`)
    }
  }
}

export async function generateEmbeddings(
  texts,
  batchSize = settings.EMBEDDING_BATCH_SIZE,
  customEmbedder = null
) {
  if (!texts || texts.length === 0) return []
  const effectiveBatch = batchSize > 0 ? batchSize : settings.EMBEDDING_BATCH_SIZE
  const embedFn = customEmbedder || (await getEmbeddingPipeline())
  const allEmbeddings = []

  for (let i = 0; i < texts.length; i += effectiveBatch) {
    const batchTexts = texts.slice(i, i + effectiveBatch)
    try {
      const vectors = await embedFn(batchTexts)
      for (const vec of vectors) {
        const plainFloats = Array.from(vec, (x) => Number(x))
        validateVector(plainFloats, settings.EMBEDDING_DIMENSION)
        allEmbeddings.push(plainFloats)
      }
    } catch (err) {
      if (err instanceof EmbeddingModelError) throw err
      throw new EmbeddingModelError(`Embedding inference failed: ${err.message}`)
    }
  }
  return allEmbeddings
}

export async function generateQueryEmbedding(query, customEmbedder = null) {
  const cleaned = String(query || '').trim()
  if (!cleaned) {
    throw new AppError('Search query cannot be empty.', 400)
  }
  const vectors = await generateEmbeddings([cleaned], 1, customEmbedder)
  if (!vectors || vectors.length === 0) {
    throw new EmbeddingModelError('Failed to generate embedding for query.')
  }
  return vectors[0]
}

export async function processPaperEmbeddings(
  paperId,
  batchSize = settings.EMBEDDING_BATCH_SIZE,
  customEmbedder = null
) {
  const paper = await getPaperById(paperId)
  if (!paper) {
    throw new AppError(`Paper with ID '${paperId}' not found.`, 404)
  }

  const pendingChunks = await getPendingChunks(paperId)
  const totalChunks = Number(paper.chunk_count || 0)

  if (pendingChunks.length === 0) {
    const { status } = await refreshPaperEmbeddingStatus(paperId, totalChunks, false)
    return { processedChunks: 0, totalChunks, status }
  }

  const effectiveBatch = batchSize > 0 ? batchSize : settings.EMBEDDING_BATCH_SIZE
  let processedCount = 0

  try {
    for (let i = 0; i < pendingChunks.length; i += effectiveBatch) {
      const batch = pendingChunks.slice(i, i + effectiveBatch)
      const batchTexts = batch.map((c) => c.content)
      const vectors = await generateEmbeddings(batchTexts, batch.length, customEmbedder)

      const pairs = batch.map((chunk, idx) => ({
        chunkId: chunk.id,
        vector: vectors[idx],
      }))
      await saveChunkEmbeddingBatch(pairs)
      processedCount += pairs.length
    }

    const { status } = await refreshPaperEmbeddingStatus(paperId, totalChunks, false)
    return { processedChunks: processedCount, totalChunks, status }
  } catch (err) {
    await refreshPaperEmbeddingStatus(paperId, totalChunks, true).catch(() => {})
    throw err
  }
}
