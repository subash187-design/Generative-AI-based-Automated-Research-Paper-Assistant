import React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export const MarkdownView = ({
  content,
  onCitationClick,
  className = '',
}) => {
  return (
    <div className={`prose prose-slate max-w-none text-slate-800 leading-relaxed text-sm ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => {
            const processNode = (child) => {
              if (typeof child !== 'string') return child

              const parts = child.split(/(\[S\d+(?:,\s*S\d+)*\])/g)
              if (parts.length === 1) return child

              return parts.map((part, index) => {
                const match = part.match(/^\[(S\d+(?:,\s*S\d+)*)\]$/)
                if (match) {
                  const sources = match[1].split(/,\s*/)
                  return (
                    <span key={index} className="inline-flex items-center gap-1 mx-1">
                      {sources.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => onCitationClick && onCitationClick(s)}
                          className="inline-flex items-center px-1.5 py-0.2 rounded text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:text-indigo-800 border border-indigo-200 transition-colors cursor-pointer select-none"
                          title={`Click to view source ${s}`}
                        >
                          [{s}]
                        </button>
                      ))}
                    </span>
                  )
                }
                return part
              })
            }

            return (
              <p className="mb-3 last:mb-0">
                {React.Children.map(children, processNode)}
              </p>
            )
          },
          code: ({ className: codeClassName, children, ...props }) => {
            return (
              <code
                className={`bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded font-mono text-xs ${codeClassName || ''}`}
                {...props}
              >
                {children}
              </code>
            )
          },
          table: ({ children }) => (
            <div className="overflow-x-auto my-3 border border-slate-200 rounded-lg">
              <table className="min-w-full divide-y divide-slate-200 text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 bg-slate-50 font-semibold text-slate-700 text-left">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-t border-slate-100 text-slate-700">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
