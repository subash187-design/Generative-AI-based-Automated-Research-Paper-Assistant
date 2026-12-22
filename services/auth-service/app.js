import crypto from 'node:crypto'
import express from 'express'
import {
  checkDbHealth,
  createUser,
  getUserByEmail,
  getUserById,
  getUserWithPasswordById,
  hashPassword,
  requireAuth,
  sendError,
  signJwt,
  updateUserPassword,
  updateUserProfile,
  verifyPassword,
} from '@research-assistant/shared'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function createAuthApp() {
  const app = express()
  app.use(express.json({ limit: '1mb' }))

  app.get('/health', async (_req, res) => {
    try {
      const dialect = await checkDbHealth()
      res.json({ status: 'ok', service: 'auth-service', db: dialect })
    } catch {
      res.status(503).json({
        status: 'error',
        service: 'auth-service',
        detail: 'Database unavailable',
      })
    }
  })

  // POST /api/auth/register
  app.post('/api/auth/register', async (req, res) => {
    const { name, email, password } = req.body || {}
    if (typeof name !== 'string' || name.trim().length < 2) {
      return sendError(res, 422, 'Name must be at least 2 characters.')
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return sendError(res, 422, 'Please provide a valid email address.')
    }
    if (typeof password !== 'string' || password.length < 6) {
      return sendError(res, 422, 'Password must be at least 6 characters.')
    }

    try {
      const existing = await getUserByEmail(email)
      if (existing) {
        return sendError(res, 409, 'An account with this email already exists.')
      }

      const userId = crypto.randomUUID()
      const passwordHash = hashPassword(password)
      const user = await createUser({
        id: userId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        passwordHash,
      })

      const token = signJwt({
        sub: user.id,
        email: user.email,
        name: user.name,
      })

      return res.status(201).json({
        access_token: token,
        token_type: 'bearer',
        user,
      })
    } catch (err) {
      console.error('[auth-service] /register error:', err)
      return sendError(res, 500, 'Failed to register user account.')
    }
  })

  // POST /api/auth/login
  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body || {}
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return sendError(res, 422, 'Email and password are required.')
    }

    try {
      const userRecord = await getUserByEmail(email)
      if (!userRecord || !verifyPassword(password, userRecord.password_hash)) {
        return sendError(res, 401, 'Invalid email or password.')
      }

      const user = {
        id: userRecord.id,
        name: userRecord.name,
        email: userRecord.email,
        created_at: userRecord.created_at,
      }
      const token = signJwt({
        sub: user.id,
        email: user.email,
        name: user.name,
      })

      return res.json({
        access_token: token,
        token_type: 'bearer',
        user,
      })
    } catch (err) {
      console.error('[auth-service] /login error:', err)
      return sendError(res, 500, 'Failed to authenticate user.')
    }
  })

  // GET /api/auth/me
  app.get('/api/auth/me', requireAuth, async (req, res) => {
    try {
      const user = await getUserById(req.user.id)
      if (!user) {
        return sendError(res, 401, 'User account no longer exists.')
      }
      return res.json({ user })
    } catch (err) {
      console.error('[auth-service] /me error:', err)
      return sendError(res, 500, 'Failed to fetch current user.')
    }
  })

  // PATCH /api/auth/me
  app.patch('/api/auth/me', requireAuth, async (req, res) => {
    const { name, email } = req.body || {}
    if (typeof name !== 'string' || name.trim().length < 2) {
      return sendError(res, 422, 'Name must be at least 2 characters.')
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return sendError(res, 422, 'Please provide a valid email address.')
    }

    try {
      const normalizedEmail = email.trim().toLowerCase()
      const existing = await getUserByEmail(normalizedEmail)
      if (existing && existing.id !== req.user.id) {
        return sendError(res, 409, 'Another account already uses that email address.')
      }

      const updatedUser = await updateUserProfile({
        userId: req.user.id,
        name: name.trim(),
        email: normalizedEmail,
      })
      if (!updatedUser) {
        return sendError(res, 404, 'User account not found.')
      }

      const accessToken = signJwt({
        sub: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
      })
      return res.json({ user: updatedUser, access_token: accessToken })
    } catch (err) {
      console.error('[auth-service] PATCH /me error:', err)
      return sendError(res, 500, 'Failed to update user profile.')
    }
  })

  // POST /api/auth/change-password
  app.post('/api/auth/change-password', requireAuth, async (req, res) => {
    const { current_password, new_password } = req.body || {}
    if (typeof current_password !== 'string' || !current_password) {
      return sendError(res, 422, 'Current password is required.')
    }
    if (typeof new_password !== 'string' || new_password.length < 6) {
      return sendError(res, 422, 'New password must be at least 6 characters.')
    }

    try {
      const userRecord = await getUserWithPasswordById(req.user.id)
      if (!userRecord || !verifyPassword(current_password, userRecord.password_hash)) {
        return sendError(res, 401, 'Current password is incorrect.')
      }

      const newHash = hashPassword(new_password)
      await updateUserPassword({ userId: req.user.id, passwordHash: newHash })
      return res.json({ message: 'Password updated successfully.' })
    } catch (err) {
      console.error('[auth-service] /change-password error:', err)
      return sendError(res, 500, 'Failed to change password.')
    }
  })

  return app
}
