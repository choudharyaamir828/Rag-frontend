import { useEffect, useRef, useState } from 'react'
import {
  Eraser,
  Loader2,
  MessageSquare,
  SendHorizontal,
  Sparkles,
} from 'lucide-react'
import Message from './Message'

/**
 * Main chat pane: messages, suggestions, composer.
 */
export default function ChatWindow({
  messages,
  asking,
  onAsk,
  onClear,
  hasDocuments,
  onOpenSource,
  suggestions = [],
  suggestionsLoading = false,
  scopeLabel,
}) {
  const [input, setInput] = useState('')
  const bottomRef = useRef(null)
  const textareaRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, asking])

  const submit = () => {
    const q = input.trim()
    if (!q || asking) return
    setInput('')
    onAsk(q)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  const onInput = (e) => {
    setInput(e.target.value)
    const el = e.target
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="hidden items-center justify-between border-b border-slate-800 px-6 py-3 lg:flex">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Chat</h2>
            <p className="text-xs text-slate-500">
              {scopeLabel || 'Ask questions grounded in your uploaded PDFs'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={!messages.length}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Eraser className="h-3.5 w-3.5" />
          New chat
        </button>
      </div>

      <div className="custom-scrollbar flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 ? (
          <EmptyState
            hasDocuments={hasDocuments}
            onSuggestion={onAsk}
            suggestions={suggestions}
            suggestionsLoading={suggestionsLoading}
          />
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            {messages.map((m) => (
              <Message key={m.id} message={m} onOpenSource={onOpenSource} />
            ))}

            {asking && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600">
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                </div>
                <div className="rounded-2xl rounded-tl-md border border-slate-800 bg-slate-900 px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" />
                    <span className="ml-2 text-xs text-slate-500">
                      Thinking with your documents…
                    </span>
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="border-t border-slate-800 bg-slate-950/80 px-3 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <button
            type="button"
            onClick={onClear}
            disabled={!messages.length}
            className="mb-1 hidden rounded-lg p-2.5 text-slate-500 transition hover:bg-slate-800 hover:text-slate-300 disabled:opacity-30 sm:inline-flex lg:hidden"
            title="New chat"
          >
            <Eraser className="h-4 w-4" />
          </button>

          <div className="relative flex-1">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={onInput}
              onKeyDown={onKeyDown}
              placeholder={
                hasDocuments
                  ? 'Ask a question about your PDFs…'
                  : 'Upload a PDF first, then ask a question…'
              }
              disabled={asking}
              className="custom-scrollbar max-h-40 w-full resize-none rounded-2xl border border-slate-800 bg-slate-900 py-3 pl-4 pr-12 text-sm text-slate-100 placeholder:text-slate-600 outline-none ring-violet-500/0 transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={submit}
              disabled={asking || !input.trim()}
              className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-500"
              aria-label="Send message"
            >
              {asking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <SendHorizontal className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
        <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-600">
          Enter to send · Shift+Enter for new line · Click sources to open PDF
          pages · Multi-turn memory enabled
        </p>
      </div>
    </div>
  )
}

function EmptyState({
  hasDocuments,
  onSuggestion,
  suggestions,
  suggestionsLoading,
}) {
  const fallback = hasDocuments
    ? [
        'Summarize the main points of the document',
        'What are the key definitions?',
        'Explain the most important formula',
      ]
    : []

  const chips =
    hasDocuments && suggestions?.length ? suggestions : fallback

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 to-indigo-600/20 ring-1 ring-violet-500/30">
        <MessageSquare className="h-8 w-8 text-violet-400" />
      </div>
      <h3 className="text-lg font-semibold text-slate-100">
        {hasDocuments ? 'Ready when you are' : 'Upload a PDF to begin'}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">
        {hasDocuments
          ? 'Ask anything about your documents. Answers include page citations you can open.'
          : 'Add one or more PDFs from the sidebar. We extract, chunk, and embed text for retrieval.'}
      </p>

      {suggestionsLoading && (
        <p className="mt-4 flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Generating study questions…
        </p>
      )}

      {chips.length > 0 && (
        <div className="mt-6 flex w-full flex-col gap-2">
          {chips.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSuggestion(s)}
              className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2.5 text-left text-sm text-slate-300 transition hover:border-violet-500/40 hover:bg-slate-900 hover:text-white"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
