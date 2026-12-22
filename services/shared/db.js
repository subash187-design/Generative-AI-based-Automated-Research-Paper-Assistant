import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import pg from 'pg'
import pgvector from 'pgvector/pg'
import { settings } from './config.js'

const { Pool } = pg

let activeDialect = null // 'postgresql' | 'sqlite'
let pgPool = null
let sqliteDb = null
let initPromise = null

function normalizePgUrl(rawUrl) {
  // Convert SQLAlchemy-style URLs like postgresql+psycopg:// to postgresql://
  return rawUrl.replace(/^postgresql\+[^:]+:\/\//i, 'postgresql://')
}

async function initPostgres(pool) {
  const client = await pool.connect()
  try {
    await client.query('CREATE EXTENSION IF NOT EXISTS vector;')
    await pgvector.registerTypes(client)
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `)
    await client.query(`
      CREATE TABLE IF NOT EXISTS papers (
        id UUID PRIMARY KEY,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        original_filename VARCHAR(255) NOT NULL,
        stored_filename VARCHAR(255) NOT NULL,
        title VARCHAR(500),
        page_count INTEGER NOT NULL,
        extracted_page_count INTEGER NOT NULL,
        chunk_count INTEGER NOT NULL DEFAULT 0,
        embedded_chunk_count INTEGER NOT NULL DEFAULT 0,
        embedding_status VARCHAR(50) NOT NULL DEFAULT 'pending',
        file_size_bytes INTEGER NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `)
    await client.query(
      'ALTER TABLE papers ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;'
    )
    await client.query(
      'CREATE INDEX IF NOT EXISTS ix_papers_user_id ON papers (user_id);'
    )
    await client.query(`
      CREATE TABLE IF NOT EXISTS paper_chunks (
        id UUID PRIMARY KEY,
        paper_id UUID NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL,
        page_number INTEGER NOT NULL,
        content TEXT NOT NULL,
        embedding VECTOR(${settings.EMBEDDING_DIMENSION}),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_paper_chunk_index UNIQUE (paper_id, chunk_index)
      );
    `)
    await client.query(
      'CREATE INDEX IF NOT EXISTS ix_paper_chunks_paper_id ON paper_chunks (paper_id);'
    )
    await client.query(
      'CREATE INDEX IF NOT EXISTS ix_paper_chunks_page_number ON paper_chunks (page_number);'
    )
    await client.query(
      'CREATE INDEX IF NOT EXISTS ix_paper_chunks_lookup ON paper_chunks (paper_id, chunk_index);'
    )
  } finally {
    client.release()
  }
}

function initSqlite(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  }
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA busy_timeout = 5000;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS papers (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      original_filename TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      title TEXT,
      page_count INTEGER NOT NULL,
      extracted_page_count INTEGER NOT NULL,
      chunk_count INTEGER NOT NULL DEFAULT 0,
      embedded_chunk_count INTEGER NOT NULL DEFAULT 0,
      embedding_status TEXT NOT NULL DEFAULT 'pending',
      file_size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS paper_chunks (
      id TEXT PRIMARY KEY,
      paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
      chunk_index INTEGER NOT NULL,
      page_number INTEGER NOT NULL,
      content TEXT NOT NULL,
      embedding TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (paper_id, chunk_index)
    );
    CREATE INDEX IF NOT EXISTS ix_paper_chunks_paper_id ON paper_chunks (paper_id);
    CREATE INDEX IF NOT EXISTS ix_paper_chunks_page_number ON paper_chunks (page_number);
    CREATE INDEX IF NOT EXISTS ix_paper_chunks_lookup ON paper_chunks (paper_id, chunk_index);
  `)

  // Safe migration for pre-existing SQLite databases lacking user_id
  const paperCols = db.prepare("PRAGMA table_info('papers')").all()
  if (!paperCols.some((col) => col.name === 'user_id')) {
    db.exec('ALTER TABLE papers ADD COLUMN user_id TEXT;')
  }
  db.exec('CREATE INDEX IF NOT EXISTS ix_papers_user_id ON papers (user_id);')
  return db
}

export async function getDb() {
  if (activeDialect) {
    return { dialect: activeDialect, pgPool, sqliteDb }
  }
  if (!initPromise) {
    initPromise = (async () => {
      const dbUrl = settings.DATABASE_URL
      if (dbUrl.startsWith('sqlite:') || process.env.FORCE_SQLITE === 'true') {
        const targetPath = dbUrl.startsWith('sqlite:///')
          ? dbUrl.replace('sqlite:///', '')
          : settings.SQLITE_PATH
        sqliteDb = initSqlite(targetPath)
        activeDialect = 'sqlite'
        console.log(`[DB] Connected to SQLite database at ${targetPath}`)
        return { dialect: activeDialect, pgPool: null, sqliteDb }
      }

      const pool = new Pool({
        connectionString: normalizePgUrl(dbUrl),
        max: settings.DB_POOL_SIZE,
        connectionTimeoutMillis: 2000,
      })

      pool.on('connect', async (client) => {
        try {
          await pgvector.registerTypes(client)
        } catch {
          // Handled during initial connect
        }
      })

      try {
        await pool.query('SELECT 1')
        await initPostgres(pool)
        pgPool = pool
        activeDialect = 'postgresql'
        console.log('[DB] Connected successfully to PostgreSQL with pgvector')
      } catch (err) {
        await pool.end().catch(() => {})
        console.warn(
          `[DB] PostgreSQL unreachable (${err.message}). Falling back to local SQLite at ${settings.SQLITE_PATH}`
        )
        sqliteDb = initSqlite(settings.SQLITE_PATH)
        activeDialect = 'sqlite'
      }
      return { dialect: activeDialect, pgPool, sqliteDb }
    })()
  }
  return initPromise
}

export function resetDbForTests(customSqlitePath = ':memory:') {
  if (sqliteDb) {
    try {
      sqliteDb.close()
    } catch {
      // ignore
    }
  }
  sqliteDb = initSqlite(customSqlitePath)
  pgPool = null
  activeDialect = 'sqlite'
  initPromise = Promise.resolve({ dialect: 'sqlite', pgPool: null, sqliteDb })
  return sqliteDb
}

export async function checkDbHealth() {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    await pool.query('SELECT 1')
    return 'postgresql'
  }
  sdb.prepare('SELECT 1').get()
  return 'sqlite'
}

export async function createUser({ id, name, email, passwordHash }) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  const now = new Date().toISOString()
  const normalizedEmail = String(email).trim().toLowerCase()

  if (dialect === 'postgresql') {
    const res = await pool.query(
      `INSERT INTO users (id, name, email, password_hash, created_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, created_at`,
      [id, name.trim(), normalizedEmail, passwordHash, now]
    )
    return res.rows[0]
  }

  sdb
    .prepare(
      `INSERT INTO users (id, name, email, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(id, name.trim(), normalizedEmail, passwordHash, now)
  return { id, name: name.trim(), email: normalizedEmail, created_at: now }
}

export async function getUserByEmail(email) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  const normalizedEmail = String(email).trim().toLowerCase()
  if (dialect === 'postgresql') {
    const res = await pool.query('SELECT * FROM users WHERE email = $1', [normalizedEmail])
    return res.rows[0] || null
  }
  return sdb.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) || null
}

export async function getUserById(userId) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const res = await pool.query(
      'SELECT id, name, email, created_at FROM users WHERE id = $1',
      [userId]
    )
    return res.rows[0] || null
  }
  return (
    sdb
      .prepare('SELECT id, name, email, created_at FROM users WHERE id = ?')
      .get(userId) || null
  )
}

export async function getUserWithPasswordById(userId) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const res = await pool.query('SELECT * FROM users WHERE id = $1', [userId])
    return res.rows[0] || null
  }
  return sdb.prepare('SELECT * FROM users WHERE id = ?').get(userId) || null
}

export async function updateUserProfile({ userId, name, email }) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  const cleanName = String(name).trim()
  const cleanEmail = String(email).trim().toLowerCase()

  if (dialect === 'postgresql') {
    const res = await pool.query(
      `UPDATE users SET name = $1, email = $2 WHERE id = $3
       RETURNING id, name, email, created_at`,
      [cleanName, cleanEmail, userId]
    )
    return res.rows[0] || null
  }

  sdb
    .prepare('UPDATE users SET name = ?, email = ? WHERE id = ?')
    .run(cleanName, cleanEmail, userId)
  return getUserById(userId)
}

export async function updateUserPassword({ userId, passwordHash }) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const res = await pool.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING id',
      [passwordHash, userId]
    )
    return Boolean(res.rows[0])
  }
  const info = sdb
    .prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    .run(passwordHash, userId)
  return Number(info?.changes || 0) > 0
}

export async function createPaperWithChunks(paper, chunks) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  const now = new Date().toISOString()
  const userId = paper.user_id ?? null

  if (dialect === 'postgresql') {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `INSERT INTO papers
          (id, user_id, original_filename, stored_filename, title, page_count, extracted_page_count,
           chunk_count, embedded_chunk_count, embedding_status, file_size_bytes, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          paper.id,
          userId,
          paper.original_filename,
          paper.stored_filename,
          paper.title ?? null,
          paper.page_count,
          paper.extracted_page_count,
          chunks.length,
          0,
          'pending',
          paper.file_size_bytes,
          now,
          now,
        ]
      )
      for (const ch of chunks) {
        await client.query(
          `INSERT INTO paper_chunks (id, paper_id, chunk_index, page_number, content, embedding, created_at)
           VALUES ($1,$2,$3,$4,$5,NULL,$6)`,
          [ch.id, paper.id, ch.chunk_index, ch.page_number, ch.text, now]
        )
      }
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
    return { ...paper, chunk_count: chunks.length, embedded_chunk_count: 0, embedding_status: 'pending', created_at: now, updated_at: now }
  }

  // SQLite atomic transaction
  sdb.exec('BEGIN TRANSACTION')
  try {
    sdb
      .prepare(
        `INSERT INTO papers
          (id, user_id, original_filename, stored_filename, title, page_count, extracted_page_count,
           chunk_count, embedded_chunk_count, embedding_status, file_size_bytes, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        paper.id,
        userId,
        paper.original_filename,
        paper.stored_filename,
        paper.title ?? null,
        paper.page_count,
        paper.extracted_page_count,
        chunks.length,
        0,
        'pending',
        paper.file_size_bytes,
        now,
        now
      )
    const insertChunk = sdb.prepare(
      `INSERT INTO paper_chunks (id, paper_id, chunk_index, page_number, content, embedding, created_at)
       VALUES (?,?,?,?,?,NULL,?)`
    )
    for (const ch of chunks) {
      insertChunk.run(ch.id, paper.id, ch.chunk_index, ch.page_number, ch.text, now)
    }
    sdb.exec('COMMIT')
  } catch (err) {
    sdb.exec('ROLLBACK')
    throw err
  }
  return { ...paper, chunk_count: chunks.length, embedded_chunk_count: 0, embedding_status: 'pending', created_at: now, updated_at: now }
}

export async function listPapers(limit = 20, offset = 0, userId = null) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    if (userId) {
      const countRes = await pool.query(
        'SELECT COUNT(*)::int AS total FROM papers WHERE user_id = $1',
        [userId]
      )
      const rowsRes = await pool.query(
        'SELECT * FROM papers WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [userId, limit, offset]
      )
      return { items: rowsRes.rows, total: countRes.rows[0].total, limit, offset }
    }
    const countRes = await pool.query('SELECT COUNT(*)::int AS total FROM papers')
    const rowsRes = await pool.query(
      'SELECT * FROM papers ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset]
    )
    return { items: rowsRes.rows, total: countRes.rows[0].total, limit, offset }
  }

  if (userId) {
    const totalRow = sdb
      .prepare('SELECT COUNT(*) AS total FROM papers WHERE user_id = ?')
      .get(userId)
    const items = sdb
      .prepare('SELECT * FROM papers WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(userId, limit, offset)
    return { items, total: Number(totalRow?.total || 0), limit, offset }
  }

  const totalRow = sdb.prepare('SELECT COUNT(*) AS total FROM papers').get()
  const items = sdb
    .prepare('SELECT * FROM papers ORDER BY created_at DESC LIMIT ? OFFSET ?')
    .all(limit, offset)
  return { items, total: Number(totalRow?.total || 0), limit, offset }
}

export async function getPaperById(paperId, userId = null) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const res = userId
      ? await pool.query('SELECT * FROM papers WHERE id = $1 AND user_id = $2', [
          paperId,
          userId,
        ])
      : await pool.query('SELECT * FROM papers WHERE id = $1', [paperId])
    return res.rows[0] || null
  }
  return (
    (userId
      ? sdb.prepare('SELECT * FROM papers WHERE id = ? AND user_id = ?').get(paperId, userId)
      : sdb.prepare('SELECT * FROM papers WHERE id = ?').get(paperId)) || null
  )
}

export async function getPapersByIds(paperIds, userId = null) {
  if (!paperIds || paperIds.length === 0) return []
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const res = userId
      ? await pool.query(
          'SELECT * FROM papers WHERE id = ANY($1::uuid[]) AND user_id = $2',
          [paperIds, userId]
        )
      : await pool.query('SELECT * FROM papers WHERE id = ANY($1::uuid[])', [paperIds])
    return res.rows
  }
  const placeholders = paperIds.map(() => '?').join(',')
  return userId
    ? sdb
        .prepare(`SELECT * FROM papers WHERE id IN (${placeholders}) AND user_id = ?`)
        .all(...paperIds, userId)
    : sdb.prepare(`SELECT * FROM papers WHERE id IN (${placeholders})`).all(...paperIds)
}

export async function getPaperChunksPaginated(paperId, limit = 50, offset = 0) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const countRes = await pool.query(
      'SELECT COUNT(*)::int AS total FROM paper_chunks WHERE paper_id = $1',
      [paperId]
    )
    const rowsRes = await pool.query(
      `SELECT id, paper_id, chunk_index, page_number, content,
              (embedding IS NOT NULL) AS has_embedding, created_at
       FROM paper_chunks
       WHERE paper_id = $1
       ORDER BY chunk_index ASC
       LIMIT $2 OFFSET $3`,
      [paperId, limit, offset]
    )
    return {
      items: rowsRes.rows.map((r) => ({ ...r, has_embedding: Boolean(r.has_embedding) })),
      total: countRes.rows[0].total,
      limit,
      offset,
    }
  }

  const totalRow = sdb
    .prepare('SELECT COUNT(*) AS total FROM paper_chunks WHERE paper_id = ?')
    .get(paperId)
  const rows = sdb
    .prepare(
      `SELECT id, paper_id, chunk_index, page_number, content,
              (embedding IS NOT NULL) AS has_embedding, created_at
       FROM paper_chunks
       WHERE paper_id = ?
       ORDER BY chunk_index ASC
       LIMIT ? OFFSET ?`
    )
    .all(paperId, limit, offset)
  return {
    items: rows.map((r) => ({ ...r, has_embedding: Boolean(r.has_embedding) })),
    total: Number(totalRow?.total || 0),
    limit,
    offset,
  }
}

export async function getChunksForPaper(paperId, limit = null) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const query =
      limit !== null
        ? 'SELECT id, paper_id, chunk_index, page_number, content, created_at FROM paper_chunks WHERE paper_id = $1 ORDER BY chunk_index ASC LIMIT $2'
        : 'SELECT id, paper_id, chunk_index, page_number, content, created_at FROM paper_chunks WHERE paper_id = $1 ORDER BY chunk_index ASC'
    const params = limit !== null ? [paperId, limit] : [paperId]
    const res = await pool.query(query, params)
    return res.rows
  }
  const query =
    limit !== null
      ? 'SELECT id, paper_id, chunk_index, page_number, content, created_at FROM paper_chunks WHERE paper_id = ? ORDER BY chunk_index ASC LIMIT ?'
      : 'SELECT id, paper_id, chunk_index, page_number, content, created_at FROM paper_chunks WHERE paper_id = ? ORDER BY chunk_index ASC'
  return limit !== null
    ? sdb.prepare(query).all(paperId, limit)
    : sdb.prepare(query).all(paperId)
}

export async function deletePaperById(paperId, userId = null) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const res = userId
      ? await pool.query('DELETE FROM papers WHERE id = $1 AND user_id = $2 RETURNING *', [
          paperId,
          userId,
        ])
      : await pool.query('DELETE FROM papers WHERE id = $1 RETURNING *', [paperId])
    return res.rows[0] || null
  }
  const existing = userId
    ? sdb.prepare('SELECT * FROM papers WHERE id = ? AND user_id = ?').get(paperId, userId)
    : sdb.prepare('SELECT * FROM papers WHERE id = ?').get(paperId)
  if (!existing) return null
  if (userId) {
    sdb.prepare('DELETE FROM papers WHERE id = ? AND user_id = ?').run(paperId, userId)
  } else {
    sdb.prepare('DELETE FROM papers WHERE id = ?').run(paperId)
  }
  return existing
}

export async function getPendingChunks(paperId) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  if (dialect === 'postgresql') {
    const res = await pool.query(
      `SELECT id, paper_id, chunk_index, page_number, content
       FROM paper_chunks
       WHERE paper_id = $1 AND embedding IS NULL
       ORDER BY chunk_index ASC`,
      [paperId]
    )
    return res.rows
  }
  return sdb
    .prepare(
      `SELECT id, paper_id, chunk_index, page_number, content
       FROM paper_chunks
       WHERE paper_id = ? AND embedding IS NULL
       ORDER BY chunk_index ASC`
    )
    .all(paperId)
}

export async function saveChunkEmbeddingBatch(chunkVectors) {
  if (!chunkVectors.length) return
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()

  if (dialect === 'postgresql') {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      for (const { chunkId, vector } of chunkVectors) {
        await client.query(
          'UPDATE paper_chunks SET embedding = $1 WHERE id = $2',
          [pgvector.toSql(vector), chunkId]
        )
      }
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
    return
  }

  sdb.exec('BEGIN TRANSACTION')
  try {
    const stmt = sdb.prepare('UPDATE paper_chunks SET embedding = ? WHERE id = ?')
    for (const { chunkId, vector } of chunkVectors) {
      stmt.run(JSON.stringify(vector), chunkId)
    }
    sdb.exec('COMMIT')
  } catch (err) {
    sdb.exec('ROLLBACK')
    throw err
  }
}

export async function refreshPaperEmbeddingStatus(paperId, totalChunks, failed = false) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()
  const now = new Date().toISOString()

  let embeddedCount = 0
  if (dialect === 'postgresql') {
    const res = await pool.query(
      'SELECT COUNT(*)::int AS cnt FROM paper_chunks WHERE paper_id = $1 AND embedding IS NOT NULL',
      [paperId]
    )
    embeddedCount = res.rows[0].cnt
    const status =
      embeddedCount >= totalChunks
        ? 'completed'
        : failed
          ? embeddedCount === 0
            ? 'failed'
            : 'partial'
          : 'partial'
    await pool.query(
      'UPDATE papers SET embedded_chunk_count = $1, embedding_status = $2, updated_at = $3 WHERE id = $4',
      [embeddedCount, status, now, paperId]
    )
    return { embeddedCount, status }
  }

  const row = sdb
    .prepare(
      'SELECT COUNT(*) AS cnt FROM paper_chunks WHERE paper_id = ? AND embedding IS NOT NULL'
    )
    .get(paperId)
  embeddedCount = Number(row?.cnt || 0)
  const status =
    embeddedCount >= totalChunks
      ? 'completed'
      : failed
        ? embeddedCount === 0
          ? 'failed'
          : 'partial'
        : 'partial'
  sdb
    .prepare(
      'UPDATE papers SET embedded_chunk_count = ?, embedding_status = ?, updated_at = ? WHERE id = ?'
    )
    .run(embeddedCount, status, now, paperId)
  return { embeddedCount, status }
}

export async function searchVectorChunks(queryVector, topK, paperIds = null, userId = null) {
  const { dialect, pgPool: pool, sqliteDb: sdb } = await getDb()

  if (dialect === 'postgresql') {
    const params = [pgvector.toSql(queryVector)]
    let filterSql = ''
    if (userId) {
      params.push(userId)
      filterSql += ` AND p.user_id = $${params.length}::uuid`
    }
    if (paperIds && paperIds.length > 0) {
      params.push(paperIds)
      filterSql += ` AND c.paper_id = ANY($${params.length}::uuid[])`
    }
    params.push(topK)
    const sql = `
      SELECT c.id AS chunk_id, c.paper_id, p.title AS paper_title, p.original_filename,
             c.page_number, c.chunk_index, c.content AS text,
             (c.embedding <=> $1) AS distance
      FROM paper_chunks c
      JOIN papers p ON c.paper_id = p.id
      WHERE c.embedding IS NOT NULL ${filterSql}
      ORDER BY distance ASC
      LIMIT $${params.length}
    `
    const res = await pool.query(sql, params)
    return res.rows.map((r) => {
      const sim = Math.max(0.0, Math.min(1.0, 1.0 - Number(r.distance)))
      return {
        chunk_id: r.chunk_id,
        paper_id: r.paper_id,
        paper_title: r.paper_title,
        original_filename: r.original_filename,
        page_number: Number(r.page_number),
        chunk_index: Number(r.chunk_index),
        text: r.text,
        similarity_score: Number(sim.toFixed(4)),
      }
    })
  }

  // SQLite dot-product cosine similarity fallback
  let sql = `
    SELECT c.id AS chunk_id, c.paper_id, p.title AS paper_title, p.original_filename,
           c.page_number, c.chunk_index, c.content AS text, c.embedding
    FROM paper_chunks c
    JOIN papers p ON c.paper_id = p.id
    WHERE c.embedding IS NOT NULL
  `
  const params = []
  if (userId) {
    sql += ' AND p.user_id = ?'
    params.push(userId)
  }
  if (paperIds && paperIds.length > 0) {
    const placeholders = paperIds.map(() => '?').join(',')
    sql += ` AND c.paper_id IN (${placeholders})`
    params.push(...paperIds)
  }

  const rows = sdb.prepare(sql).all(...params)
  const scored = []
  for (const row of rows) {
    let vec
    try {
      vec = JSON.parse(row.embedding)
    } catch {
      continue
    }
    if (!Array.isArray(vec) || vec.length !== queryVector.length) continue
    let dot = 0
    for (let i = 0; i < queryVector.length; i += 1) {
      dot += queryVector[i] * Number(vec[i])
    }
    const sim = Math.max(0.0, Math.min(1.0, dot))
    scored.push({
      chunk_id: row.chunk_id,
      paper_id: row.paper_id,
      paper_title: row.paper_title,
      original_filename: row.original_filename,
      page_number: Number(row.page_number),
      chunk_index: Number(row.chunk_index),
      text: row.text,
      similarity_score: Number(sim.toFixed(4)),
    })
  }

  scored.sort((a, b) => b.similarity_score - a.similarity_score)
  return scored.slice(0, topK)
}
