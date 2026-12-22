import React, { useState } from 'react'
import { FileText, ChevronDown, ChevronUp } from 'lucide-react'

export const CitationCard = ({
  source,
  defaultExpanded = false,
  className = '',
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)

  return (
    <div
      className={`border rounded-lg p-3 bg-white shadow-xs transition-colors ${
        source.is_cited ? 'border-indigo-300 ring-1 ring-indigo-100' : 'border-slate-200'
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            [{source.source_id}]
          </span>
          <span className="inline-flex items-center text-xs font-medium text-slate-700 truncate max-w-[280px]">
            <FileText className="w-3.5 h-3.5 mr-1 text-slate-400 shrink-0" />
            {source.paper_title || source.original_filename}
          </span>
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">
            Page {source.page_number}
          </span>
          {source.similarity_score !== undefined && (
            <span
              className="text-xs text-slate-500 font-mono"
              title="Cosine similarity score (higher is more relevant)"
            >
              Sim: {source.similarity_score.toFixed(3)}
            </span>
          )}
          {source.is_cited && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Cited in answer
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors shrink-0"
          aria-label={isExpanded ? 'Collapse excerpt' : 'Expand excerpt'}
        >
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {isExpanded ? (
        <div className="mt-2.5 pt-2 border-t border-slate-100 text-xs text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded font-serif">
          {source.text}
        </div>
      ) : (
        <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
          {source.text}
        </p>
      )}
    </div>
  )
}
