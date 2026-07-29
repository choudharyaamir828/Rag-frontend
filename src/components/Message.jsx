import { useState } from 'react'
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  User,
} from 'lucide-react'
import MarkdownContent from './MarkdownContent'

function downloadMarkdown(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Single chat bubble with sources (clickable → PDF page) and export.
 */
export default function Message({ message, onOpenSource }) {
  const isUser = message.role === 'user'
  const sources = message.sources || []
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content || '')
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10)
    downloadMarkdown(`answer-${stamp}.md`, message.content || '')
  }

  return (
    <div
      className={`animate-fade-in-up flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      <div
        className={`
          flex h-8 w-8 shrink-0 items-center justify-center rounded-full
          ${
            isUser
              ? 'bg-indigo-600 text-white'
              : message.isError
                ? 'bg-rose-600/80 text-white'
                : 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white'
          }
        `}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      <div className={`max-w-[min(100%,42rem)] min-w-0 ${isUser ? 'items-end' : ''}`}>
        <div
          className={`
            rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm
            ${
              isUser
                ? 'rounded-tr-md bg-indigo-600 text-white'
                : message.isError
                  ? 'rounded-tl-md border border-rose-500/30 bg-rose-500/10 text-rose-100'
                  : 'rounded-tl-md border border-slate-800 bg-slate-900 text-slate-100'
            }
          `}
        >
          {isUser || message.isError ? (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          ) : (
            <MarkdownContent content={message.content} />
          )}
        </div>

        {!isUser && !message.isError && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-500 transition hover:bg-slate-800 hover:text-slate-300"
              title="Copy answer"
            >
              <Copy className="h-3 w-3" />
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-500 transition hover:bg-slate-800 hover:text-slate-300"
              title="Download as Markdown"
            >
              <Download className="h-3 w-3" />
              Export .md
            </button>
          </div>
        )}

        {!isUser && sources.length > 0 && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            >
              <FileText className="h-3.5 w-3.5" />
              {sources.length} source{sources.length === 1 ? '' : 's'}
              {open ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {open && (
              <ul className="mt-2 space-y-2">
                {sources.map((src, i) => (
                  <li key={`${src.document_id}-${src.page}-${i}`}>
                    <button
                      type="button"
                      onClick={() => onOpenSource?.(src)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-left transition hover:border-violet-500/40 hover:bg-slate-900"
                      title="Open PDF at this page"
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <span className="truncate text-xs font-semibold text-violet-300">
                          {src.filename || 'Unknown file'}
                        </span>
                        {src.page != null && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-300 ring-1 ring-violet-500/30">
                            Page {src.page}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-400">
                        {src.snippet}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
