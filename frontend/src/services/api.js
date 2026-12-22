/**
 * Centralized API client for Research Paper Assistant Express API Gateway.
 */

export class ApiError extends Error {
  constructor(message, status = 500, detail, isNetworkError = false) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail || message
    this.isNetworkError = isNetworkError
  }
}

const TOKEN_STORAGE_KEY = 'research_assistant_token'
let unauthorizedHandler = null

export function getAuthToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setAuthToken(token) {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } catch {
    // ignore storage quota errors
  }
}

export function clearAuthToken() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function onUnauthorized(cb) {
  unauthorizedHandler = cb
}

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
const HEALTH_URL = BASE_URL.endsWith('/api')
  ? `${BASE_URL.slice(0, -4)}/health`
  : `${BASE_URL}/health`

async function request(endpoint, options = {}, overrideFullUrl = null) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  const normalizedEndpoint =
    BASE_URL.endsWith('/api') && path.startsWith('/api/')
      ? path.slice(4)
      : BASE_URL.endsWith('/api') && path === '/api'
        ? ''
        : path
  const url = overrideFullUrl || `${BASE_URL}${normalizedEndpoint}`

  const headers = new Headers(options.headers || {})
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const token = getAuthToken()
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response
  try {
    response = await fetch(url, {
      ...options,
      headers,
    })
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown network failure'
    throw new ApiError(
      `Unable to connect to backend API Gateway. Please verify services are running. (${errorMsg})`,
      0,
      errorMsg,
      true
    )
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`
    try {
      const errData = await response.json()
      if (errData && errData.detail) {
        if (typeof errData.detail === 'string') {
          detail = errData.detail
        } else if (Array.isArray(errData.detail)) {
          detail = errData.detail.map((e) => e.msg || JSON.stringify(e)).join('; ')
        } else {
          detail = JSON.stringify(errData.detail)
        }
      }
    } catch {
      // Body not JSON
    }
    if (response.status === 401 && !endpoint.startsWith('/api/auth/login') && !endpoint.startsWith('/api/auth/register')) {
      clearAuthToken()
      if (unauthorizedHandler) unauthorizedHandler()
    }
    throw new ApiError(detail, response.status, detail)
  }

  return response.json()
}

export const api = {
  // Authentication
  async register({ name, email, password }) {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    })
  },

  async login({ email, password }) {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },

  async getMe() {
    return request('/api/auth/me')
  },

  async updateProfile({ name, email }) {
    return request('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ name, email }),
    })
  },

  async changePassword({ currentPassword, newPassword }) {
    return request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    })
  },

  // System Health
  async getHealth() {
    return request('/health', {}, HEALTH_URL)
  },

  // Papers Management
  async getPapers(limit = 50, offset = 0) {
    return request(`/api/papers?limit=${limit}&offset=${offset}`)
  },

  async getPaper(paperId) {
    return request(`/api/papers/${paperId}`)
  },

  async getPaperChunks(paperId, limit = 100, offset = 0) {
    return request(`/api/papers/${paperId}/chunks?limit=${limit}&offset=${offset}`)
  },

  async uploadPaper(file) {
    const formData = new FormData()
    formData.append('file', file)
    return request('/api/papers/ingest', {
      method: 'POST',
      body: formData,
    })
  },

  async deletePaper(paperId) {
    return request(`/api/papers/${paperId}`, {
      method: 'DELETE',
    })
  },

  async retryEmbeddings(paperId) {
    return request(`/api/papers/${paperId}/embed`, {
      method: 'POST',
    })
  },

  // Semantic Search
  async search(query, topK = 5, paperIds) {
    return request('/api/search', {
      method: 'POST',
      body: JSON.stringify({
        query,
        top_k: topK,
        paper_ids: paperIds && paperIds.length > 0 ? paperIds : undefined,
      }),
    })
  },

  // RAG Question Answering
  async askQuestion(question, topK = 5, paperIds) {
    return request('/api/chat/ask', {
      method: 'POST',
      body: JSON.stringify({
        question,
        top_k: topK,
        paper_ids: paperIds && paperIds.length > 0 ? paperIds : undefined,
      }),
    })
  },

  // Research Intelligence: Summarize
  async summarize(paperId, detailLevel = 'standard') {
    return request('/api/research/summarize', {
      method: 'POST',
      body: JSON.stringify({
        paper_id: paperId,
        detail_level: detailLevel,
      }),
    })
  },

  // Research Intelligence: Compare
  async compare(paperIds, criteria) {
    return request('/api/research/compare', {
      method: 'POST',
      body: JSON.stringify({
        paper_ids: paperIds,
        criteria: criteria && criteria.length > 0 ? criteria : undefined,
      }),
    })
  },

  // Research Intelligence: Analyze
  async analyze(paperId, analysisType) {
    return request('/api/research/analyze', {
      method: 'POST',
      body: JSON.stringify({
        paper_id: paperId,
        analysis_type: analysisType,
      }),
    })
  },

  // Research Intelligence: Gaps
  async identifyGaps(paperIds, focusAreas) {
    return request('/api/research/gaps', {
      method: 'POST',
      body: JSON.stringify({
        paper_ids: paperIds,
        focus_areas: focusAreas && focusAreas.length > 0 ? focusAreas : undefined,
      }),
    })
  },
}
