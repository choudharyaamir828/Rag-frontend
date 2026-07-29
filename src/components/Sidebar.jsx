import { FileText, LogOut, RefreshCw } from 'lucide-react'
import UploadArea from './UploadArea'
import DocumentList from './DocumentList'
import { useAuth } from '../context/AuthContext'

function formatProviderLine(providerInfo) {
  if (!providerInfo?.llm_provider) return 'ChromaDB · multi-provider'
  const llm = providerInfo.llm_provider
  const emb = providerInfo.embedding_provider || llm
  if (llm === emb) return `${llm} · ChromaDB`
  return `${llm} / ${emb} · ChromaDB`
}

export default function Sidebar({
  documents,
  loading,
  uploading,
  onUpload,
  onDelete,
  onRefresh,
  providerInfo,
  selectedIds,
  onToggleSelect,
  onSelectAllReady,
  onClearSelection,
  externalPreview,
  onExternalPreviewClose,
}) {
  const { user, logout } = useAuth()
  const readyCount = documents.filter((d) => d.status === 'ready').length
  const selectedReady = selectedIds.filter((id) =>
    documents.some((d) => d.id === id && d.status === 'ready'),
  ).length

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="hidden border-b border-slate-800 px-4 py-4 lg:block">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-500/20">
            <FileText className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-semibold tracking-tight text-white">
              PDF RAG Chat
            </h1>
            <p
              className="truncate text-xs text-slate-400"
              title={
                providerInfo
                  ? `LLM: ${providerInfo.llm_model || '?'} · Embed: ${providerInfo.embedding_model || '?'}`
                  : undefined
              }
            >
              {formatProviderLine(providerInfo)}
            </p>
          </div>
        </div>
      </div>

      {user && (
        <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold uppercase text-violet-300 ring-1 ring-slate-700">
            {(user.username || '?').slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-200">
              {user.username}
            </p>
            <p className="truncate text-[10px] text-slate-500">Private account</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-800 hover:text-rose-300"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="border-b border-slate-800 p-4">
        <UploadArea onUpload={onUpload} uploading={uploading} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Documents
            <span className="ml-1.5 font-normal text-slate-600">
              ({readyCount}/{documents.length})
            </span>
          </h2>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading || uploading}
            className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-slate-300 disabled:opacity-40"
            title="Refresh list"
            aria-label="Refresh document list"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="text-slate-600">Search:</span>
          <button
            type="button"
            onClick={onSelectAllReady}
            className="rounded-md bg-slate-800 px-1.5 py-0.5 text-slate-400 ring-1 ring-slate-700 hover:text-slate-200"
          >
            All ready
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            className="rounded-md bg-slate-800 px-1.5 py-0.5 text-slate-400 ring-1 ring-slate-700 hover:text-slate-200"
          >
            Clear
          </button>
          <span className="ml-auto text-slate-500">
            {selectedReady === 0
              ? 'All docs'
              : `${selectedReady} selected`}
          </span>
        </div>

        <DocumentList
          documents={documents}
          loading={loading}
          onDelete={onDelete}
          selectedIds={selectedIds}
          onToggleSelect={onToggleSelect}
          externalPreview={externalPreview}
          onExternalPreviewClose={onExternalPreviewClose}
        />
      </div>

      <div className="border-t border-slate-800 px-4 py-3">
        <p className="text-[11px] leading-relaxed text-slate-600">
          Tick documents to limit search. Click a source page in chat to open
          the PDF there.
        </p>
      </div>
    </div>
  )
}
