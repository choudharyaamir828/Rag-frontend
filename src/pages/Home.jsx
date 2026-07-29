import { useCallback, useEffect, useMemo, useState } from 'react'
import { Menu, X } from 'lucide-react'
import Sidebar from '../components/Sidebar'
import ChatWindow from '../components/ChatWindow'
import {
  askQuestionStream,
  deleteDocument,
  getErrorMessage,
  healthCheck,
  listDocuments,
  suggestQuestions,
  uploadDocuments,
} from '../api/api'
import { useAuth } from '../context/AuthContext'

const SESSION_KEY = 'pdf_rag_session_id'

/**
 * Main application page — documents, scoped RAG chat, history, preview.
 */
export default function Home() {
  const { user } = useAuth()
  const [documents, setDocuments] = useState([])
  const [messages, setMessages] = useState([])
  const [docsLoading, setDocsLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [providerInfo, setProviderInfo] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [sessionId, setSessionId] = useState(
    () => localStorage.getItem(SESSION_KEY) || null,
  )
  const [previewJump, setPreviewJump] = useState(null) // { doc, page }
  const [suggestions, setSuggestions] = useState([])
  const [suggestionsLoading, setSuggestionsLoading] = useState(false)

  // Per-user session key so accounts never share chat restore
  const sessionStorageKey = user
    ? `${SESSION_KEY}_${user.id}`
    : SESSION_KEY

  const refreshDocuments = useCallback(async () => {
    try {
      const docs = await listDocuments()
      setDocuments(docs)
      setError(null)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load documents.'))
    } finally {
      setDocsLoading(false)
    }
  }, [])

  // Reset UI state when user changes (login as different account)
  useEffect(() => {
    setDocuments([])
    setMessages([])
    setSelectedIds([])
    setPreviewJump(null)
    setSuggestions([])
    setDocsLoading(true)
    setSessionId(localStorage.getItem(sessionStorageKey) || null)
    refreshDocuments()
    healthCheck()
      .then((data) => setProviderInfo(data))
      .catch(() => setProviderInfo(null))
  }, [user?.id, sessionStorageKey, refreshDocuments])

  // Poll while any document is still processing
  useEffect(() => {
    const busy = documents.some(
      (d) => d.status === 'processing' || d.status === 'pending',
    )
    if (!busy) return undefined
    const id = setInterval(() => {
      refreshDocuments()
    }, 2000)
    return () => clearInterval(id)
  }, [documents, refreshDocuments])

  // Suggested questions when ready docs change
  useEffect(() => {
    const ready = documents.filter((d) => d.status === 'ready')
    if (!ready.length) {
      setSuggestions([])
      return
    }
    let cancelled = false
    setSuggestionsLoading(true)
    const ids =
      selectedIds.length > 0
        ? selectedIds.filter((id) => ready.some((d) => d.id === id))
        : ready.map((d) => d.id)

    suggestQuestions(ids)
      .then((list) => {
        if (!cancelled) setSuggestions(list)
      })
      .catch(() => {
        if (!cancelled) setSuggestions([])
      })
      .finally(() => {
        if (!cancelled) setSuggestionsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [documents, selectedIds])

  // Restore last session messages for this user
  useEffect(() => {
    const sid = localStorage.getItem(sessionStorageKey)
    if (!sid || !user) return
    let cancelled = false
    import('../api/api').then(({ getChatSession }) => {
      getChatSession(sid)
        .then((session) => {
          if (cancelled || !session?.messages?.length) return
          setSessionId(session.id)
          setMessages(
            session.messages.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              sources: m.sources || [],
              createdAt: m.created_at,
            })),
          )
        })
        .catch(() => {
          localStorage.removeItem(sessionStorageKey)
          setSessionId(null)
        })
    })
    return () => {
      cancelled = true
    }
  }, [user?.id, sessionStorageKey])

  const handleUpload = async (files) => {
    if (!files?.length) return
    setUploading(true)
    setError(null)
    try {
      const result = await uploadDocuments(files)
      await refreshDocuments()
      if (result.errors?.length) {
        const msg = result.errors
          .map((e) => `${e.filename}: ${e.error}`)
          .join('\n')
        setError(msg)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Upload failed.'))
      await refreshDocuments()
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (id) => {
    setError(null)
    try {
      await deleteDocument(id)
      setDocuments((prev) => prev.filter((d) => d.id !== id))
      setSelectedIds((prev) => prev.filter((x) => x !== id))
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete document.'))
    }
  }

  const buildHistory = (msgs) =>
    msgs
      .filter((m) => !m.isError && (m.role === 'user' || m.role === 'assistant'))
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }))

  const handleAsk = async (question) => {
    const trimmed = question.trim()
    if (!trimmed || asking) return

    const userMsg = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmed,
      sources: [],
      createdAt: new Date().toISOString(),
    }
    const botId = crypto.randomUUID()
    const botMsg = {
      id: botId,
      role: 'assistant',
      content: '',
      sources: [],
      createdAt: new Date().toISOString(),
      streaming: true,
    }
    setMessages((prev) => [...prev, userMsg, botMsg])
    setAsking(true)
    setError(null)

    const history = buildHistory(messages)
    const documentIds =
      selectedIds.length > 0
        ? selectedIds.filter((id) =>
            documents.some((d) => d.id === id && d.status === 'ready'),
          )
        : []

    try {
      await askQuestionStream(
        trimmed,
        { documentIds, history, sessionId },
        {
          onToken: (text) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? { ...m, content: (m.content || '') + text }
                  : m,
              ),
            )
          },
          onSources: (sources) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId ? { ...m, sources: sources || [] } : m,
              ),
            )
          },
          onDone: (payload) => {
            if (payload.session_id) {
              setSessionId(payload.session_id)
              localStorage.setItem(sessionStorageKey, payload.session_id)
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? {
                      ...m,
                      content: payload.answer || m.content,
                      streaming: false,
                    }
                  : m,
              ),
            )
          },
          onError: (message) => {
            setError(message)
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? {
                      ...m,
                      content: m.content || `Sorry — ${message}`,
                      isError: !m.content,
                      streaming: false,
                    }
                  : m,
              ),
            )
          },
        },
      )
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to get an answer.')
      setError(msg)
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? {
                ...m,
                content: m.content || `Sorry — ${msg}`,
                isError: !m.content,
                streaming: false,
              }
            : m,
        ),
      )
    } finally {
      setAsking(false)
    }
  }

  const handleClearChat = () => {
    setMessages([])
    setError(null)
    setSessionId(null)
    localStorage.removeItem(sessionStorageKey)
  }

  const handleOpenSource = (src) => {
    const doc = documents.find((d) => d.id === src.document_id)
    if (!doc) {
      setError(
        `Document for source “${src.filename || 'unknown'}” is not in the list (may have been deleted).`,
      )
      return
    }
    setPreviewJump({ doc, page: src.page || undefined })
    setSidebarOpen(true)
  }

  const scopeLabel = useMemo(() => {
    if (!selectedIds.length) return 'Searching all ready documents'
    const names = documents
      .filter((d) => selectedIds.includes(d.id))
      .map((d) => d.filename)
    if (!names.length) return 'Searching all ready documents'
    if (names.length === 1) return `Scoped: ${names[0]}`
    return `Scoped: ${names.length} documents`
  }, [selectedIds, documents])

  return (
    <div className="flex h-full min-h-0 bg-slate-950 text-slate-100">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-40 flex w-[min(100%,20rem)] flex-col border-r border-slate-800
          bg-slate-900 transition-transform duration-200 ease-out
          lg:static lg:z-0 lg:w-80 lg:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 lg:hidden">
          <span className="text-sm font-semibold text-slate-200">Documents</span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <Sidebar
          documents={documents}
          loading={docsLoading}
          uploading={uploading}
          onUpload={handleUpload}
          onDelete={handleDelete}
          onRefresh={refreshDocuments}
          providerInfo={providerInfo}
          selectedIds={selectedIds}
          onToggleSelect={(id) =>
            setSelectedIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
            )
          }
          onSelectAllReady={() =>
            setSelectedIds(
              documents.filter((d) => d.status === 'ready').map((d) => d.id),
            )
          }
          onClearSelection={() => setSelectedIds([])}
          externalPreview={previewJump}
          onExternalPreviewClose={() => setPreviewJump(null)}
        />
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-800 bg-slate-900/80 px-3 py-2.5 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800"
            aria-label="Open documents sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-semibold tracking-tight">PDF RAG Chat</h1>
            <p className="truncate text-xs text-slate-500">
              {documents.filter((d) => d.status === 'ready').length} ready
              {selectedIds.length ? ` · ${selectedIds.length} scoped` : ''}
            </p>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="mx-4 mt-3 flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            <p className="whitespace-pre-wrap">{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 rounded-md p-1 text-rose-300 hover:bg-rose-500/20"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <ChatWindow
          messages={messages}
          asking={asking}
          onAsk={handleAsk}
          onClear={handleClearChat}
          hasDocuments={documents.some((d) => d.status === 'ready')}
          onOpenSource={handleOpenSource}
          suggestions={suggestions}
          suggestionsLoading={suggestionsLoading}
          scopeLabel={scopeLabel}
        />
      </main>

    </div>
  )
}
