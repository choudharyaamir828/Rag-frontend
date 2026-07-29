import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'

/**
 * Convert common LLM math delimiters so remark-math / KaTeX can render them.
 * Supports: \(...\), \[...\], $...$, $$...$$
 */
export function normalizeMathDelimiters(text) {
  if (!text) return ''
  let out = String(text)

  // Display math: \[ ... \]  →  $$ ... $$
  out = out.replace(/\\\[([\s\S]*?)\\\]/g, (_, expr) => `\n$$\n${expr.trim()}\n$$\n`)

  // Inline math: \( ... \)  →  $ ... $
  out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_, expr) => `$${expr.trim()}$`)

  // Some models emit \( without full escapes in plain form — already handled
  // Fix double-dollar spacing issues from model output
  out = out.replace(/\$\$\s*\n\s*\$\$/g, '')

  return out
}

/**
 * Renders assistant markdown with GitHub-flavored markdown + KaTeX math.
 */
export default function MarkdownContent({ content, className = '' }) {
  const source = normalizeMathDelimiters(content)

  return (
    <div className={`markdown-body break-words ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [
            rehypeKatex,
            {
              throwOnError: false,
              errorColor: '#f87171',
              strict: 'ignore',
            },
          ],
        ]}
        components={{
          // Keep links safe and styled
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-violet-300 underline decoration-violet-500/40 underline-offset-2 hover:text-violet-200"
            >
              {children}
            </a>
          ),
          // Avoid huge raw HTML
          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
          ul: ({ children }) => (
            <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          h1: ({ children }) => (
            <h3 className="mb-2 mt-3 text-base font-semibold text-slate-50 first:mt-0">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h3 className="mb-2 mt-3 text-base font-semibold text-slate-50 first:mt-0">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="mb-1.5 mt-2.5 text-sm font-semibold text-slate-100 first:mt-0">
              {children}
            </h4>
          ),
          h4: ({ children }) => (
            <h5 className="mb-1 mt-2 text-sm font-semibold text-slate-200 first:mt-0">
              {children}
            </h5>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-50">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-slate-200">{children}</em>,
          code: ({ className: codeClass, children, ...props }) => {
            const isBlock = /language-/.test(codeClass || '')
            if (isBlock) {
              return (
                <code className={codeClass} {...props}>
                  {children}
                </code>
              )
            }
            return (
              <code
                className="rounded bg-slate-800 px-1 py-0.5 text-[0.85em] text-violet-200 ring-1 ring-slate-700"
                {...props}
              >
                {children}
              </code>
            )
          },
          pre: ({ children }) => (
            <pre className="mb-2 overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs ring-1 ring-slate-800 last:mb-0">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="mb-2 border-l-2 border-violet-500/50 pl-3 text-slate-300 last:mb-0">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="mb-2 overflow-x-auto last:mb-0">
              <table className="min-w-full border-collapse text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-slate-700 bg-slate-800 px-2 py-1 text-left font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-slate-800 px-2 py-1 align-top">{children}</td>
          ),
          hr: () => <hr className="my-3 border-slate-800" />,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
