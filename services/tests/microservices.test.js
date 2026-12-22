import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

import {
  hashPassword,
  isValidUuid,
  resetDbForTests,
  signJwt,
  verifyJwt,
  verifyPassword,
  createPaperWithChunks,
} from '@research-assistant/shared'
import { createAuthApp } from '../auth-service/app.js'
import { createGatewayApp } from '../api-gateway/app.js'
import { createEmbeddingSearchApp } from '../embedding-search-service/app.js'
import {
  generateEmbeddings,
  validateVector,
} from '../embedding-search-service/embeddingEngine.js'
import { createPaperApp } from '../paper-service/app.js'
import { chunkDocumentPages, chunkText } from '../paper-service/chunking.js'
import { validatePdfBuffer } from '../paper-service/pdfParser.js'
import { createRagResearchApp } from '../rag-research-service/app.js'
import { MockLLMClient } from '../rag-research-service/llmClient.js'
import {
  buildContextAndSources,
  validateAndCleanCitations,
} from '../rag-research-service/ragEngine.js'

process.env.MOCK_EMBEDDINGS = 'true'
process.env.LLM_PROVIDER = 'mock'

function buildMinimalValidPdf(text = 'Multi head self attention scales representation learning in transformers.') {
  const safeText = text.replace(/[()\\]/g, '')
  const streamContent = `BT\n/F1 12 Tf\n72 720 Td\n(${safeText}) Tj\nET\n`
  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'ascii')} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'))
    pdf += obj
  }
  const xrefOffset = Buffer.byteLength(pdf, 'ascii')
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= objs.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return Buffer.from(pdf, 'ascii')
}

async function listenEphemeral(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      resolve({ server, url: `http://127.0.0.1:${addr.port}` })
    })
  })
}

describe('Unit Tests: Chunking, PDF Validation, Embeddings, and Citation Scrubber', () => {
  it('hashes passwords with scrypt and signs/verifies HS256 JWTs', () => {
    const hash = hashPassword('StrongPass123!')
    assert.equal(verifyPassword('StrongPass123!', hash), true)
    assert.equal(verifyPassword('WrongPass', hash), false)

    const token = signJwt({ sub: 'user-123', email: 'ada@uni.edu' })
    const decoded = verifyJwt(token)
    assert.equal(decoded.sub, 'user-123')
    assert.equal(decoded.email, 'ada@uni.edu')
    assert.equal(verifyJwt(`${token}tamper`), null)
  })

  it('validates both 36-char hyphenated and 32-char unhyphenated UUIDs', () => {
    assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true)
    assert.equal(isValidUuid('f1dac8a55d5d4e809f5869ef3eb5044a'), true)
    assert.equal(isValidUuid('not-a-uuid'), false)
    assert.equal(isValidUuid('12345'), false)
  })

  it('chunks text with overlap and preserves 1-based page numbers', () => {
    const words = Array.from({ length: 350 }, (_, i) => `word${i}`).join(' ')
    const chunks = chunkText(words, 180, 30)
    assert.equal(chunks.length, 3)

    const pageChunks = chunkDocumentPages([
      { pageNumber: 1, text: words },
      { pageNumber: 2, text: 'Second page content only.' },
    ])
    assert.equal(pageChunks.length, 4)
    assert.equal(pageChunks[0].page_number, 1)
    assert.equal(pageChunks[3].page_number, 2)
    assert.equal(pageChunks[3].chunk_index, 3)
  })

  it('rejects invalid extensions, empty buffers, and non-PDF signatures', () => {
    assert.throws(() => validatePdfBuffer(Buffer.from('abc'), 'notes.txt'), /Unsupported file type/)
    assert.throws(() => validatePdfBuffer(Buffer.alloc(0), 'empty.pdf'), /empty/)
    assert.throws(() => validatePdfBuffer(Buffer.from('NOTPDF'), 'fake.pdf'), /%PDF-/)
  })

  it('generates valid 384-d unit-normalized vectors and handles empty input', async () => {
    const empty = await generateEmbeddings([])
    assert.deepEqual(empty, [])

    const vecs = await generateEmbeddings(['Attention mechanisms in neural networks'])
    assert.equal(vecs.length, 1)
    validateVector(vecs[0], 384)
    const normSq = vecs[0].reduce((s, v) => s + v * v, 0)
    assert.ok(Math.abs(normSq - 1.0) < 1e-5)
  })

  it('scrubs fabricated citations without remapping valid sources', () => {
    const sources = [
      {
        source_id: 'S1',
        paper_id: '11111111-1111-1111-1111-111111111111',
        paper_title: 'Attention',
        original_filename: 'attention.pdf',
        page_number: 3,
        chunk_id: '22222222-2222-2222-2222-222222222222',
        chunk_index: 0,
        text: 'Multi-head attention allows joint subspace attendance.',
        similarity_score: 0.9,
        is_cited: false,
      },
    ]

    const { cleanedAnswer, sources: updated } = validateAndCleanCitations(
      'Transformers use attention [S1] and magic [S99].',
      sources
    )
    assert.ok(cleanedAnswer.includes('[S1]'))
    assert.ok(!cleanedAnswer.includes('[S99]'))
    assert.equal(updated[0].is_cited, true)

    const { contextStr } = buildContextAndSources([
      { ...sources[0], text: sources[0].text },
    ])
    assert.ok(contextStr.includes('=== CONTEXT CHUNK S1 ==='))
  })
})

describe('End-to-End Microservices Integration (Gateway + Auth + Paper + Embedding + RAG)', () => {
  let tmpDir
  let authSvc
  let embedSvc
  let paperSvc
  let ragSvc
  let gatewaySvc
  let user1Token
  let user1Id
  let user2Token
  let paper1Id
  let paper2Id

  before(async () => {
    resetDbForTests(':memory:')
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rpa-node-test-'))

    authSvc = await listenEphemeral(createAuthApp())
    embedSvc = await listenEphemeral(createEmbeddingSearchApp())
    paperSvc = await listenEphemeral(
      createPaperApp({
        embeddingServiceUrl: embedSvc.url,
        uploadDir: tmpDir,
      })
    )
    ragSvc = await listenEphemeral(
      createRagResearchApp({
        embeddingServiceUrl: embedSvc.url,
        llmClient: new MockLLMClient(),
      })
    )
    gatewaySvc = await listenEphemeral(
      createGatewayApp({
        authServiceUrl: authSvc.url,
        paperServiceUrl: paperSvc.url,
        embeddingServiceUrl: embedSvc.url,
        ragServiceUrl: ragSvc.url,
      })
    )
  })

  after(async () => {
    gatewaySvc?.server?.close()
    ragSvc?.server?.close()
    paperSvc?.server?.close()
    embedSvc?.server?.close()
    authSvc?.server?.close()
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
    }
  })

  it('aggregates health checks across all 4 microservices at GET /health', async () => {
    const res = await fetch(`${gatewaySvc.url}/health`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.status, 'ok')
    assert.equal(body.services.length, 4)
  })

  it('registers, logs in, rejects unauthenticated access, and blocks duplicate emails', async () => {
    const unauth = await fetch(`${gatewaySvc.url}/api/papers`)
    assert.equal(unauth.status, 401)

    const regRes = await fetch(`${gatewaySvc.url}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Researcher',
        email: 'alice@university.edu',
        password: 'password123',
      }),
    })
    assert.equal(regRes.status, 201)
    const regData = await regRes.json()
    assert.ok(regData.access_token)
    user1Token = regData.access_token
    user1Id = regData.user.id

    const dupRes = await fetch(`${gatewaySvc.url}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Clone',
        email: 'alice@university.edu',
        password: 'password123',
      }),
    })
    assert.equal(dupRes.status, 409)

    const badLogin = await fetch(`${gatewaySvc.url}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@university.edu', password: 'wrong' }),
    })
    assert.equal(badLogin.status, 401)

    const loginRes = await fetch(`${gatewaySvc.url}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@university.edu', password: 'password123' }),
    })
    assert.equal(loginRes.status, 200)
    const loginData = await loginRes.json()
    assert.ok(loginData.access_token)

    const meRes = await fetch(`${gatewaySvc.url}/api/auth/me`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    })
    assert.equal(meRes.status, 200)
    assert.equal((await meRes.json()).user.email, 'alice@university.edu')

    // Profile update + password change
    const patchRes = await fetch(`${gatewaySvc.url}/api/auth/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ name: 'Dr. Alice Researcher', email: 'alice@university.edu' }),
    })
    assert.equal(patchRes.status, 200)
    const patchData = await patchRes.json()
    assert.equal(patchData.user.name, 'Dr. Alice Researcher')
    user1Token = patchData.access_token

    const badPassRes = await fetch(`${gatewaySvc.url}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ current_password: 'wrong', new_password: 'newpassword99' }),
    })
    assert.equal(badPassRes.status, 401)

    const chPassRes = await fetch(`${gatewaySvc.url}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ current_password: 'password123', new_password: 'newpassword99' }),
    })
    assert.equal(chPassRes.status, 200)

    const reloginRes = await fetch(`${gatewaySvc.url}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@university.edu', password: 'newpassword99' }),
    })
    assert.equal(reloginRes.status, 200)
  })

  it('ingests PDFs via Gateway -> paper-service -> embedding-search-service', async () => {
    const pdfBuffer = buildMinimalValidPdf(
      'Transformer self attention eliminates recurrence and improves parallel sequence translation.'
    )
    const form = new FormData()
    form.append('file', new Blob([pdfBuffer], { type: 'application/pdf' }), 'transformer.pdf')

    const res = await fetch(`${gatewaySvc.url}/api/papers/ingest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: form,
    })
    assert.equal(res.status, 201)
    const data = await res.json()
    assert.equal(data.original_filename, 'transformer.pdf')
    assert.equal(data.embedding_status, 'completed')
    assert.equal(data.chunk_count, 1)
    paper1Id = data.paper_id

    // Ingest second paper for comparison and gap discovery
    const pdf2 = buildMinimalValidPdf(
      'Deep residual learning introduces identity shortcut connections for convolutional networks.'
    )
    const form2 = new FormData()
    form2.append('file', new Blob([pdf2], { type: 'application/pdf' }), 'resnet.pdf')
    const res2 = await fetch(`${gatewaySvc.url}/api/papers/ingest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: form2,
    })
    assert.equal(res2.status, 201)
    paper2Id = (await res2.json()).paper_id
  })

  it('lists papers, retrieves chunks, performs semantic search, and isolates users', async () => {
    const listRes = await fetch(`${gatewaySvc.url}/api/papers`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    })
    assert.equal(listRes.status, 200)
    const listData = await listRes.json()
    assert.equal(listData.total, 2)

    const chunksRes = await fetch(`${gatewaySvc.url}/api/papers/${paper1Id}/chunks`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    })
    assert.equal(chunksRes.status, 200)
    const chunksData = await chunksRes.json()
    assert.equal(chunksData.items[0].has_embedding, true)

    const searchRes = await fetch(`${gatewaySvc.url}/api/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({
        query: 'self attention recurrence translation',
        top_k: 5,
        paper_ids: [paper1Id],
      }),
    })
    assert.equal(searchRes.status, 200)
    const searchData = await searchRes.json()
    assert.equal(searchData.total_results, 1)
    assert.equal(searchData.results[0].paper_id, paper1Id)
    assert.equal(searchData.results[0].page_number, 1)

    // Register User 2 and ensure zero cross-user leakage
    const reg2 = await fetch(`${gatewaySvc.url}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bob Reviewer',
        email: 'bob@university.edu',
        password: 'password456',
      }),
    })
    user2Token = (await reg2.json()).access_token

    const bobList = await fetch(`${gatewaySvc.url}/api/papers`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    })
    assert.equal((await bobList.json()).total, 0)

    const bobGet = await fetch(`${gatewaySvc.url}/api/papers/${paper1Id}`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    })
    assert.equal(bobGet.status, 404)

    const bobSearch = await fetch(`${gatewaySvc.url}/api/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user2Token}`,
      },
      body: JSON.stringify({ query: 'self attention', top_k: 5 }),
    })
    assert.equal((await bobSearch.json()).total_results, 0)

    const bobDelete = await fetch(`${gatewaySvc.url}/api/papers/${paper1Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user2Token}` },
    })
    assert.equal(bobDelete.status, 404)
  })

  it('executes grounded RAG Q&A via Gateway -> rag-research-service -> embedding-search-service', async () => {
    const askRes = await fetch(`${gatewaySvc.url}/api/chat/ask`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({
        question: 'How does self attention eliminate recurrence?',
        top_k: 5,
        paper_ids: [paper1Id],
      }),
    })
    assert.equal(askRes.status, 200)
    const askData = await askRes.json()
    assert.equal(askData.insufficient_evidence, false)
    assert.ok(askData.answer.includes('[S1]'))
    assert.equal(askData.sources[0].original_filename, 'transformer.pdf')
    assert.equal(askData.sources[0].page_number, 1)
  })

  it('executes Phase VI summarize, compare, analyze, and gaps endpoints', async () => {
    const sumRes = await fetch(`${gatewaySvc.url}/api/research/summarize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ paper_id: paper1Id, detail_level: 'standard' }),
    })
    assert.equal(sumRes.status, 200)
    const sumData = await sumRes.json()
    assert.equal(sumData.processing_metadata.strategy, 'single-stage')
    assert.ok(sumData.sections.methodology)

    const cmpRes = await fetch(`${gatewaySvc.url}/api/research/compare`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ paper_ids: [paper1Id, paper2Id] }),
    })
    assert.equal(cmpRes.status, 200)
    const cmpData = await cmpRes.json()
    assert.equal(cmpData.papers.length, 2)

    const analyzeRes = await fetch(`${gatewaySvc.url}/api/research/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ paper_id: paper1Id, analysis_type: 'limitations' }),
    })
    assert.equal(analyzeRes.status, 200)
    const analyzeData = await analyzeRes.json()
    assert.ok(Array.isArray(analyzeData.author_reported_limitations))
    assert.ok(Array.isArray(analyzeData.inferred_limitations))

    const gapsRes = await fetch(`${gatewaySvc.url}/api/research/gaps`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ paper_ids: [paper1Id, paper2Id] }),
    })
    assert.equal(gapsRes.status, 200)
    const gapsData = await gapsRes.json()
    assert.ok(gapsData.gaps.length >= 1)
  })

  it('retries pending embeddings and cascades deletion cleanly', async () => {
    // Insert a pending paper manually without embeddings and retry via /embed
    const pendingId = '99999999-9999-4999-8999-999999999999'
    await createPaperWithChunks(
      {
        id: pendingId,
        user_id: user1Id,
        original_filename: 'pending.pdf',
        stored_filename: `${pendingId}.pdf`,
        title: null,
        page_count: 1,
        extracted_page_count: 1,
        file_size_bytes: 512,
      },
      [
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          chunk_index: 0,
          page_number: 1,
          text: 'Pending chunk content for recovery test.',
        },
      ]
    )

    const retryRes = await fetch(`${gatewaySvc.url}/api/papers/${pendingId}/embed`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
    })
    assert.equal(retryRes.status, 200)
    const retryData = await retryRes.json()
    assert.equal(retryData.status, 'completed')
    assert.equal(retryData.processed_chunks, 1)

    // Delete transformer paper and verify cascade
    const delRes = await fetch(`${gatewaySvc.url}/api/papers/${paper1Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user1Token}` },
    })
    assert.equal(delRes.status, 200)

    const getDeleted = await fetch(`${gatewaySvc.url}/api/papers/${paper1Id}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    })
    assert.equal(getDeleted.status, 404)
  })
})
