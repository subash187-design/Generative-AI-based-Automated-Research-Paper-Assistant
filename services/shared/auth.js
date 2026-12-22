import crypto from 'node:crypto'
import { settings } from './config.js'
import { sendError } from './errors.js'

const KEY_LENGTH = 64

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(String(password), salt, KEY_LENGTH).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false
  }
  const [salt, keyHex] = storedHash.split(':')
  if (!salt || !keyHex) return false

  const expected = Buffer.from(keyHex, 'hex')
  const actual = crypto.scryptSync(String(password), salt, KEY_LENGTH)
  if (expected.length !== actual.length) return false
  return crypto.timingSafeEqual(expected, actual)
}

function toBase64Url(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8')
  return buf.toString('base64url')
}

export function signJwt(
  payload,
  {
    secret = settings.JWT_SECRET,
    expiresInSeconds = settings.JWT_EXPIRES_IN_SECONDS,
  } = {}
) {
  const nowSec = Math.floor(Date.now() / 1000)
  const fullPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + expiresInSeconds,
  }
  const headerB64 = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payloadB64 = toBase64Url(JSON.stringify(fullPayload))
  const data = `${headerB64}.${payloadB64}`
  const sigB64 = crypto.createHmac('sha256', secret).update(data).digest('base64url')
  return `${data}.${sigB64}`
}

export function verifyJwt(token, secret = settings.JWT_SECRET) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [headerB64, payloadB64, sigB64] = parts
  const data = `${headerB64}.${payloadB64}`
  const expectedSig = crypto.createHmac('sha256', secret).update(data).digest('base64url')

  const sigBuf = Buffer.from(sigB64, 'utf8')
  const expectedBuf = Buffer.from(expectedSig, 'utf8')
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'))
    if (header.alg !== 'HS256') return null
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    const nowSec = Math.floor(Date.now() / 1000)
    if (typeof payload.exp === 'number' && payload.exp <= nowSec) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

export function extractBearerToken(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization
  if (typeof authHeader !== 'string') return null
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : null
}

export function requireAuth(req, res, next) {
  const token = extractBearerToken(req)
  if (!token) {
    return sendError(res, 401, 'Authentication required. Please sign in.')
  }
  const payload = verifyJwt(token)
  if (!payload || !payload.sub) {
    return sendError(res, 401, 'Invalid or expired authentication session. Please sign in again.')
  }
  req.user = {
    id: payload.sub,
    email: payload.email || null,
    name: payload.name || null,
  }
  req.authToken = token
  return next()
}
