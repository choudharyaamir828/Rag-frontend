import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  X,
} from 'lucide-react'
import { getDocumentFileUrl, getStoredAccessToken } from '../api/api'

/**
 * Full-viewport PDF preview modal (portaled to document.body so it is not
 * trapped by the sidebar's transform / overflow).
 *
 * Cross-origin PDF iframes often fail; we fetch as a blob and embed blob: URL.
 */
export default function PdfPreviewModal({ pdfDoc, page, onClose }) {
  const titleId = useId()
  const [blobUrl, setBlobUrl] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!pdfDoc) {
      setBlobUrl(null)
      setError(null)
      setLoading(false)
      return undefined
    }

    let cancelled = false
    let objectUrl = null
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError(null)
      setBlobUrl(null)
      try {
        // Do NOT send Accept: application/pdf — DRF returns 406 when only
        // JSON renderers are configured. Default Accept works fine.
        // JWT required for multi-user isolation.
        const token = getStoredAccessToken()
        const res = await fetch(getDocumentFileUrl(pdfDoc.id), {
          signal: controller.signal,
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!res.ok) {
          throw new Error(`Failed to load PDF (${res.status})`)
        }
        const blob = await res.blob()
        if (cancelled) return
        const pdfBlob =
          blob.type === 'application/pdf'
            ? blob
            : new Blob([blob], { type: 'application/pdf' })
        objectUrl = URL.createObjectURL(pdfBlob)
        setBlobUrl(page ? `${objectUrl}#page=${page}` : objectUrl)
      } catch (err) {
        if (controller.signal.aborted || cancelled) return
        setError(err?.message || 'Could not load PDF preview.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [pdfDoc, page])

  useEffect(() => {
    if (!pdfDoc) return undefined

    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    const body = globalThis.document?.body
    const prev = body?.style?.overflow
    if (body) body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', onKey)
      if (body) body.style.overflow = prev || ''
    }
  }, [pdfDoc, onClose])

  if (!pdfDoc || typeof document === 'undefined') return null

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        aria-label="Close preview"
        onClick={onClose}
      />

      <div
        className="
          relative z-10 flex w-full flex-col overflow-hidden
          rounded-2xl border border-slate-700/80 bg-slate-950
          shadow-2xl shadow-black/60
          h-[min(94vh,920px)]
          max-w-[min(1100px,calc(100vw-1rem))]
        "
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-slate-800 bg-slate-900 px-3 py-3 sm:px-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/25 to-indigo-600/20 text-violet-300 ring-1 ring-violet-500/30">
            <FileText className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1 overflow-hidden">
            <h2
              id={titleId}
              className="truncate text-sm font-semibold tracking-tight text-slate-50 sm:text-base"
              title={pdfDoc.filename}
            >
              {pdfDoc.filename}
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-slate-500 sm:text-xs">
              PDF preview
              {page ? ` · page ${page}` : ''}
              {typeof pdfDoc.chunk_count === 'number'
                ? ` · ${pdfDoc.chunk_count} chunks indexed`
                : ''}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={!blobUrl}
              onClick={() => {
                if (!blobUrl) return
                window.open(blobUrl, '_blank', 'noopener,noreferrer')
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-300 ring-1 ring-slate-700 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
              title="Open in new tab"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Open</span>
            </button>
            <button
              type="button"
              disabled={!blobUrl}
              onClick={() => {
                if (!blobUrl) return
                const a = document.createElement('a')
                a.href = blobUrl.split('#')[0]
                a.download = pdfDoc.filename || 'document.pdf'
                a.click()
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-300 ring-1 ring-slate-700 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
              title="Download PDF"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 ring-1 ring-slate-700 transition hover:bg-slate-800 hover:text-white"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="relative min-h-0 flex-1 bg-neutral-200">
          {loading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950/90">
              <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
              <p className="text-sm text-slate-400">Loading PDF…</p>
            </div>
          )}

          {error && !loading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950 px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-400 ring-1 ring-rose-500/30">
                <AlertCircle className="h-6 w-6" />
              </div>
              <p className="max-w-md text-sm text-slate-300">{error}</p>
              <p className="max-w-sm text-xs text-slate-500">
                Sign in again if your session expired, then reopen the preview.
              </p>
            </div>
          )}

          {blobUrl && !error && (
            <iframe
              title={`Preview: ${pdfDoc.filename}`}
              src={blobUrl}
              className="h-full w-full border-0"
            />
          )}
        </div>
      </div>
    </div>
  )

  return createPortal(modal, document.body)
}
