import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export const ROOT_DIR = path.resolve(__dirname, '..', '..')
export const SERVICES_DIR = path.resolve(__dirname, '..')

// Load .env from project root if present
dotenv.config({ path: path.join(ROOT_DIR, '.env') })

function parseIntEnv(key, fallback) {
  const val = process.env[key]
  if (val === undefined || val === '') return fallback
  const parsed = Number.parseInt(val, 10)
  return Number.isNaN(parsed) ? fallback : parsed
}

function parseFloatEnv(key, fallback) {
  const val = process.env[key]
  if (val === undefined || val === '') return fallback
  const parsed = Number.parseFloat(val)
  return Number.isNaN(parsed) ? fallback : parsed
}

export const settings = {
  PROJECT_NAME: process.env.PROJECT_NAME || 'Research Paper Assistant',
  VERSION: process.env.VERSION || '0.1.0',
  ENVIRONMENT: process.env.ENVIRONMENT || 'development',

  // Microservice Ports & Hosts
  HOST: process.env.HOST || '127.0.0.1',
  GATEWAY_PORT: parseIntEnv('PORT', parseIntEnv('GATEWAY_PORT', 8000)),
  PAPER_SERVICE_PORT: parseIntEnv('PAPER_SERVICE_PORT', 8001),
  EMBEDDING_SERVICE_PORT: parseIntEnv('EMBEDDING_SERVICE_PORT', 8002),
  RAG_SERVICE_PORT: parseIntEnv('RAG_SERVICE_PORT', 8003),
  AUTH_SERVICE_PORT: parseIntEnv('AUTH_SERVICE_PORT', 8004),

  // Internal Service URLs
  PAPER_SERVICE_URL:
    process.env.PAPER_SERVICE_URL ||
    `http://127.0.0.1:${parseIntEnv('PAPER_SERVICE_PORT', 8001)}`,
  EMBEDDING_SERVICE_URL:
    process.env.EMBEDDING_SERVICE_URL ||
    `http://127.0.0.1:${parseIntEnv('EMBEDDING_SERVICE_PORT', 8002)}`,
  RAG_SERVICE_URL:
    process.env.RAG_SERVICE_URL ||
    `http://127.0.0.1:${parseIntEnv('RAG_SERVICE_PORT', 8003)}`,
  AUTH_SERVICE_URL:
    process.env.AUTH_SERVICE_URL ||
    `http://127.0.0.1:${parseIntEnv('AUTH_SERVICE_PORT', 8004)}`,

  // JWT Authentication
  JWT_SECRET:
    process.env.JWT_SECRET || 'dev-research-assistant-jwt-secret-change-in-production',
  JWT_EXPIRES_IN_SECONDS: parseIntEnv('JWT_EXPIRES_IN_SECONDS', 7 * 24 * 60 * 60),

  // Database Configuration
  DATABASE_URL:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/research_assistant',
  SQLITE_PATH:
    process.env.SQLITE_PATH ||
    path.join(SERVICES_DIR, 'data', 'research_assistant.db'),
  DB_POOL_SIZE: parseIntEnv('DB_POOL_SIZE', 5),
  DB_POOL_TIMEOUT_MS: parseIntEnv('DB_POOL_TIMEOUT', 30) * 1000,

  // Upload & Chunking Configuration
  MAX_FILE_SIZE_BYTES: parseIntEnv('MAX_FILE_SIZE_BYTES', 15 * 1024 * 1024),
  MAX_PAGE_COUNT: parseIntEnv('MAX_PAGE_COUNT', 500),
  UPLOAD_DIR: path.isAbsolute(process.env.UPLOAD_DIR || '')
    ? process.env.UPLOAD_DIR
    : path.join(SERVICES_DIR, process.env.UPLOAD_DIR || 'data/uploads'),
  CHUNK_SIZE: parseIntEnv('CHUNK_SIZE', 180),
  CHUNK_OVERLAP: parseIntEnv('CHUNK_OVERLAP', 30),
  PREVIEW_CHUNKS: parseIntEnv('PREVIEW_CHUNKS', 5),

  // Local Embeddings (Xenova/all-MiniLM-L6-v2 on CPU)
  EMBEDDING_MODEL_NAME:
    process.env.EMBEDDING_MODEL_NAME &&
    process.env.EMBEDDING_MODEL_NAME !== 'sentence-transformers/all-MiniLM-L6-v2'
      ? process.env.EMBEDDING_MODEL_NAME
      : 'Xenova/all-MiniLM-L6-v2',
  EMBEDDING_DIMENSION: parseIntEnv('EMBEDDING_DIMENSION', 384),
  EMBEDDING_BATCH_SIZE: parseIntEnv(
    'EMBEDDING_BATCH_SIZE',
    process.env.RENDER === 'true' ? 8 : 32
  ),

  // Search Defaults
  DEFAULT_SEARCH_TOP_K: parseIntEnv('DEFAULT_SEARCH_TOP_K', 5),
  MAX_SEARCH_TOP_K: parseIntEnv('MAX_SEARCH_TOP_K', 50),

  // LLM Provider Configuration (auto-detects Groq when GROQ_API_KEY or gsk_* key is provided)
  LLM_PROVIDER: (process.env.LLM_PROVIDER || 'openai').toLowerCase(),
  LLM_API_KEY:
    process.env.LLM_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.GROQ_API_KEY ||
    '',
  LLM_BASE_URL:
    process.env.LLM_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    (process.env.GROQ_API_KEY || (process.env.LLM_API_KEY || '').startsWith('gsk_')
      ? 'https://api.groq.com/openai/v1'
      : ''),
  LLM_MODEL_NAME:
    process.env.LLM_MODEL_NAME ||
    (process.env.GROQ_API_KEY || (process.env.LLM_API_KEY || '').startsWith('gsk_')
      ? 'openai/gpt-oss-120b'
      : 'gpt-4o-mini'),
  LLM_TEMPERATURE: parseFloatEnv('LLM_TEMPERATURE', 0.0),
  LLM_MAX_TOKENS: parseIntEnv('LLM_MAX_TOKENS', 3072),
  LLM_REQUEST_TIMEOUT_MS:
    parseFloatEnv('LLM_REQUEST_TIMEOUT_SECONDS', 30.0) * 1000,

  // RAG Context & Research Intelligence Caps
  RAG_CONTEXT_MAX_CHUNKS: parseIntEnv('RAG_CONTEXT_MAX_CHUNKS', 8),
  RAG_CONTEXT_MAX_WORDS: parseIntEnv('RAG_CONTEXT_MAX_WORDS', 3000),
  RAG_MIN_SIMILARITY_SCORE: parseFloatEnv('RAG_MIN_SIMILARITY_SCORE', 0.15),
  RESEARCH_MAX_COMPARE_PAPERS: parseIntEnv('RESEARCH_MAX_COMPARE_PAPERS', 5),
  RESEARCH_SUMMARIZE_CHUNK_GROUP_SIZE: parseIntEnv(
    'RESEARCH_SUMMARIZE_CHUNK_GROUP_SIZE',
    8
  ),
  RESEARCH_EVIDENCE_PER_PAPER: parseIntEnv('RESEARCH_EVIDENCE_PER_PAPER', 4),

  // CORS Origins (strip trailing slashes so origin header matching never fails)
  CORS_ORIGINS: (
    process.env.CORS_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000,http://localhost:8080'
  )
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
}

export const UUID_REGEX =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value)
}
