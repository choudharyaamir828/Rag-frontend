import { useRef, useState } from 'react'
import { FileUp, Loader2 } from 'lucide-react'

/**
 * Drag-and-drop + click-to-browse PDF upload area.
 */
export default function UploadArea({ onUpload, uploading }) {
  const inputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)

  const acceptFiles = (fileList) => {
    if (!fileList?.length || uploading) return
    const pdfs = Array.from(fileList).filter(
      (f) =>
        f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    )
    if (!pdfs.length) return
    onUpload(pdfs)
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    acceptFiles(e.dataTransfer.files)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          if (!uploading) inputRef.current?.click()
        }
      }}
      onClick={() => !uploading && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
      className={`
        group relative cursor-pointer rounded-xl border border-dashed p-5 text-center transition
        ${
          dragOver
            ? 'border-violet-400 bg-violet-500/10'
            : 'border-slate-700 bg-slate-800/40 hover:border-slate-500 hover:bg-slate-800/70'
        }
        ${uploading ? 'pointer-events-none opacity-70' : ''}
      `}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          acceptFiles(e.target.files)
          e.target.value = ''
        }}
      />

      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-800 text-violet-400 ring-1 ring-slate-700 group-hover:ring-violet-500/40">
        {uploading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <FileUp className="h-5 w-5" />
        )}
      </div>

      <p className="text-sm font-medium text-slate-200">
        {uploading ? 'Processing PDFs…' : 'Upload PDFs'}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        {uploading
          ? 'Extracting, chunking & embedding'
          : 'Drop files here or click to browse'}
      </p>
    </div>
  )
}
