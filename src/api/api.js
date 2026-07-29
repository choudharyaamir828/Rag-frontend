/**
 * Axios API client for the Django RAG backend (JWT multi-user).
 */
import axios from 'axios'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'

const TOKEN_KEY = 'pdf_rag_access'
const REFRESH_KEY = 'pdf_rag_refresh'
const USER_KEY = 'pdf_rag_user'

export function getStoredAccessToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredRefreshToken() {
  return localStorage.getItem(REFRESH_KEY)
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function setAuthTokens({ access, refresh, user }) {
  if (access) localStorage.setItem(TOKEN_KEY, access)
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh)
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearAuthTokens() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(USER_KEY)
  localStorage.removeItem('pdf_rag_session_id')
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 300_000,
  headers: {
    Accept: 'application/json',
  },
})

// Attach JWT on every request
api.interceptors.request.use((config) => {
  const token = getStoredAccessToken()
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// On 401, try refresh once then force logout
let refreshPromise = null

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/register') &&
      !original.url?.includes('/auth/refresh') &&
      !original.url?.includes('/auth/password-reset')
    ) {
      original._retry = true
      const refresh = getStoredRefreshToken()
      if (refresh) {
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL.replace(/\/$/, '')}/auth/refresh/`, {
                refresh,
              })
              .finally(() => {
                refreshPromise = null
              })
          }
          const { data } = await refreshPromise
          if (data?.access) {
            localStorage.setItem(TOKEN_KEY, data.access)
            original.headers = original.headers || {}
            original.headers.Authorization = `Bearer ${data.access}`
            return api(original)
          }
        } catch {
          clearAuthTokens()
          window.dispatchEvent(new Event('pdf-rag-logout'))
        }
      } else {
        clearAuthTokens()
        window.dispatchEvent(new Event('pdf-rag-logout'))
      }
    }
    return Promise.reject(error)
  },
)

/**
 * Extract a human-readable error message from Axios / DRF errors.
 */
export function getErrorMessage(error, fallback = 'Something went wrong.') {
  if (!error) return fallback

  if (error.response) {
    const data = error.response.data
    if (typeof data === 'string' && data.trim()) return data
    if (data?.detail) {
      return typeof data.detail === 'string'
        ? data.detail
        : JSON.stringify(data.detail)
    }
    // Field errors from DRF / registration
    if (typeof data === 'object' && data !== null) {
      const parts = []
      for (const [key, val] of Object.entries(data)) {
        if (key === 'detail') continue
        if (Array.isArray(val)) parts.push(`${key}: ${val.join(' ')}`)
        else if (typeof val === 'string') parts.push(`${key}: ${val}`)
        else if (val != null) parts.push(`${key}: ${JSON.stringify(val)}`)
      }
      if (parts.length) return parts.join('\n')
    }
    if (data?.question) {
      const q = data.question
      return Array.isArray(q) ? q.join(' ') : String(q)
    }
    if (data?.files) {
      const f = data.files
      return Array.isArray(f) ? f.join(' ') : String(f)
    }
    if (data?.errors?.length) {
      return data.errors.map((e) => e.error || e.filename).join('; ')
    }
    if (typeof data === 'object') {
      try {
        return JSON.stringify(data)
      } catch {
        /* ignore */
      }
    }
    return `Request failed (${error.response.status})`
  }

  if (error.request) {
    return 'Cannot reach the server. Is the Django backend running on port 8000?'
  }

  return error.message || fallback
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function register({ username, email, password, password_confirm }) {
  const { data } = await api.post('/auth/register/', {
    username,
    email: email || '',
    password,
    password_confirm,
  })
  setAuthTokens({
    access: data.access,
    refresh: data.refresh,
    user: data.user,
  })
  return data
}

export async function login({ username, password }) {
  const { data } = await api.post('/auth/login/', { username, password })
  setAuthTokens({
    access: data.access,
    refresh: data.refresh,
    user: data.user,
  })
  return data
}

export async function fetchMe() {
  const { data } = await api.get('/auth/me/')
  localStorage.setItem(USER_KEY, JSON.stringify(data))
  return data
}

export function logout() {
  clearAuthTokens()
  window.dispatchEvent(new Event('pdf-rag-logout'))
}

/**
 * Request a password reset for username or email.
 * In DEBUG, response may include uid + token for in-app reset without email.
 */
export async function requestPasswordReset(identifier) {
  const { data } = await api.post('/auth/password-reset/', {
    identifier: (identifier || '').trim(),
  })
  return data
}

/**
 * Confirm password reset with uid + token + new password.
 */
export async function confirmPasswordReset({
  uid,
  token,
  new_password,
  new_password_confirm,
}) {
  const { data } = await api.post('/auth/password-reset/confirm/', {
    uid,
    token,
    new_password,
    new_password_confirm,
  })
  return data
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

export async function listDocuments() {
  const { data } = await api.get('/documents/')
  return data
}

export async function uploadDocuments(files, onUploadProgress) {
  const formData = new FormData()
  const list = Array.from(files)
  list.forEach((file) => formData.append('files', file))

  const { data } = await api.post('/documents/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  })
  return data
}

export async function deleteDocument(id) {
  const { data } = await api.delete(`/documents/${id}/`)
  return data
}

/**
 * URL to stream a PDF for preview / download.
 * Token must be sent via Authorization header when fetching (not in URL).
 */
export function getDocumentFileUrl(id, opts = {}) {
  const params = new URLSearchParams()
  if (opts.download) params.set('download', '1')
  const qs = params.toString()
  const hash = opts.page ? `#page=${opts.page}` : ''

  const base = API_BASE_URL.replace(/\/$/, '')
  const path = `/documents/${id}/file/${qs ? `?${qs}` : ''}${hash}`

  if (base.startsWith('http://') || base.startsWith('https://')) {
    return `${base}${path}`
  }
  return `${base}${path}`
}

/**
 * Fetch PDF as blob with JWT (for in-app preview).
 */
export async function fetchDocumentBlob(id) {
  const token = getStoredAccessToken()
  const url = getDocumentFileUrl(id)
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) {
    throw new Error(`Failed to load PDF (${res.status})`)
  }
  return res.blob()
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

/**
 * @param {string} question
 * @param {{
 *   documentIds?: string[],
 *   history?: Array<{role: string, content: string}>,
 *   sessionId?: string|null,
 * }} [options]
 */
export async function askQuestion(question, options = {}) {
  const body = {
    question,
    document_ids: options.documentIds || [],
    history: options.history || [],
  }
  if (options.sessionId) body.session_id = options.sessionId

  const { data } = await api.post('/chat/ask/', body)
  return data
}

/**
 * Stream answer via SSE (POST body + fetch ReadableStream).
 */
export async function askQuestionStream(question, options = {}, handlers = {}) {
  const body = {
    question,
    document_ids: options.documentIds || [],
    history: options.history || [],
  }
  if (options.sessionId) body.session_id = options.sessionId

  const base = API_BASE_URL.replace(/\/$/, '')
  const url = `${base}/chat/ask/stream/`
  const token = getStoredAccessToken()

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal: handlers.signal,
  })

  if (!res.ok) {
    let detail = `Stream failed (${res.status})`
    try {
      const err = await res.json()
      if (err?.detail)
        detail =
          typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail)
    } catch {
      /* ignore */
    }
    if (res.status === 401) {
      window.dispatchEvent(new Event('pdf-rag-logout'))
    }
    handlers.onError?.(detail)
    throw new Error(detail)
  }

  const reader = res.body?.getReader()
  if (!reader) {
    handlers.onError?.('No response body for stream')
    throw new Error('No response body for stream')
  }

  const decoder = new TextDecoder()
  let buffer = ''
  let finalAnswer = ''
  let sessionId = null

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    const parts = buffer.split('\n\n')
    buffer = parts.pop() || ''

    for (const part of parts) {
      const line = part
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l.startsWith('data:'))
      if (!line) continue
      const raw = line.replace(/^data:\s*/, '')
      let event
      try {
        event = JSON.parse(raw)
      } catch {
        continue
      }

      if (event.type === 'token' && event.text) {
        finalAnswer += event.text
        handlers.onToken?.(event.text)
      } else if (event.type === 'sources') {
        handlers.onSources?.(event.sources || [])
      } else if (event.type === 'done') {
        finalAnswer = event.answer || finalAnswer
        sessionId = event.session_id ?? sessionId
        handlers.onDone?.({
          answer: finalAnswer,
          session_id: sessionId,
        })
      } else if (event.type === 'error') {
        handlers.onError?.(event.message || 'Stream error')
        throw new Error(event.message || 'Stream error')
      }
    }
  }

  return { answer: finalAnswer, session_id: sessionId }
}

export async function suggestQuestions(documentIds = []) {
  const { data } = await api.post('/chat/suggest/', {
    document_ids: documentIds,
  })
  return data.suggestions || []
}

export async function listChatSessions() {
  const { data } = await api.get('/chat/sessions/')
  return data
}

export async function createChatSession(title = 'New chat') {
  const { data } = await api.post('/chat/sessions/', { title })
  return data
}

export async function getChatSession(id) {
  const { data } = await api.get(`/chat/sessions/${id}/`)
  return data
}

export async function deleteChatSession(id) {
  const { data } = await api.delete(`/chat/sessions/${id}/`)
  return data
}

export async function healthCheck() {
  const { data } = await api.get('/health/')
  return data
}

export default api
