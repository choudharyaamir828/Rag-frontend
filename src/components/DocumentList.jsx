import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  Trash2,
} from 'lucide-react'
import PdfPreviewModal from './PdfPreviewModal'

const STATUS_STYLES = {
  ready: {
    label: 'Ready',
    className: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    icon: CheckCircle2,
  },
  processing: {
    label: 'Processing',
    className: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
    icon: Loader2,
  },
  pending: {
    label: 'Pending',
    className: 'bg-slate-500/15 text-slate-300 ring-slate-500/30',
    icon: Loader2,
  },
  failed: {
    label: 'Failed',
    className: 'bg-rose-500/15 text-rose-300 ring-rose-500/30',
    icon: AlertCircle,
  },
}

function StatusBadge({ status }) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.pending
  const Icon = cfg.icon
  const spin = status === 'processing' || status === 'pending'

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${cfg.className}`}
    >
      <Icon className={`h-3 w-3 ${spin ? 'animate-spin' : ''}`} />
      {cfg.label}
    </span>
  )
}

function formatDate(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

/**
 * Document list with preview, multi-select for retrieval scope, and delete.
 */
export default function DocumentList({
  documents,
  loading,
  onDelete,
  selectedIds = [],
  onToggleSelect,
  externalPreview,
  onExternalPreviewClose,
}) {
  const [deletingId, setDeletingId] = useState(null)
  const [previewDoc, setPreviewDoc] = useState(null)
  const [previewPage, setPreviewPage] = useState(undefined)

  const activePreview = externalPreview?.doc || previewDoc
  const activePage = externalPreview?.page ?? previewPage

  const handleDelete = async (doc) => {
    if (deletingId) return
    const ok = window.confirm(
      `Delete "${doc.filename}"?\nThis also removes its vectors from ChromaDB.`,
    )
    if (!ok) return
    setDeletingId(doc.id)
    try {
      await onDelete(doc.id)
      if (previewDoc?.id === doc.id) setPreviewDoc(null)
    } finally {
      setDeletingId(null)
    }
  }

  const openPreview = (doc, page) => {
    setPreviewDoc(doc)
    setPreviewPage(page)
  }

  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin" />
        <p className="text-xs">Loading documents…</p>
      </div>
    )
  }

  if (!documents.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-slate-800/80 bg-slate-900/40 px-4 py-10 text-center">
        <FileText className="mb-2 h-8 w-8 text-slate-600" />
        <p className="text-sm font-medium text-slate-400">No documents yet</p>
        <p className="mt-1 text-xs text-slate-600">
          Upload a PDF to start chatting
        </p>
      </div>
    )
  }

  return (
    <>
      <ul className="custom-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {documents.map((doc) => {
          const selected = selectedIds.includes(doc.id)
          return (
            <li
              key={doc.id}
              className={`group rounded-xl border p-3 transition ${
                selected
                  ? 'border-violet-500/40 bg-violet-500/5'
                  : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <label className="mt-1.5 shrink-0 cursor-pointer" title="Include in search">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => onToggleSelect?.(doc.id)}
                    disabled={doc.status !== 'ready'}
                    className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 text-violet-500 focus:ring-violet-500/40 disabled:opacity-40"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => openPreview(doc)}
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-violet-400 transition hover:bg-violet-500/20 hover:text-violet-300"
                  title="Preview PDF"
                  aria-label={`Preview ${doc.filename}`}
                >
                  <FileText className="h-4 w-4" />
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => openPreview(doc)}
                    className="block w-full truncate text-left text-sm font-medium text-slate-200 transition hover:text-violet-300"
                    title={`${doc.filename} — click to preview`}
                  >
                    {doc.filename}
                  </button>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StatusBadge status={doc.status} />
                    {doc.status === 'ready' && (
                      <span className="text-[10px] text-slate-500">
                        {doc.chunk_count} chunk{doc.chunk_count === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[10px] text-slate-600">
                    {formatDate(doc.uploaded_at)}
                  </p>
                  {doc.status === 'failed' && doc.error_message && (
                    <p
                      className="mt-1.5 line-clamp-2 text-[11px] text-rose-400/90"
                      title={doc.error_message}
                    >
                      {doc.error_message}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => openPreview(doc)}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-violet-500/10 hover:text-violet-300 sm:opacity-0 sm:group-hover:opacity-100"
                    title="Preview PDF"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc)}
                    disabled={deletingId === doc.id}
                    className="rounded-lg p-1.5 text-slate-600 transition hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
                    title="Delete document"
                  >
                    {deletingId === doc.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <PdfPreviewModal
        pdfDoc={activePreview}
        page={activePage}
        onClose={() => {
          setPreviewDoc(null)
          setPreviewPage(undefined)
          onExternalPreviewClose?.()
        }}
      />
    </>
  )
}
