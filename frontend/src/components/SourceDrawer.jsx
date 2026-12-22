import React from 'react'
import { X, BookOpen, CheckCircle2 } from 'lucide-react'
import { CitationCard } from './CitationCard'

export const SourceDrawer = ({
  isOpen,
  onClose,
  sources,
  title = 'Retrieved Evidence & Sources',
}) => {
  if (!isOpen) return null

  const citedCount = sources.filter((s) => s.is_cited).length

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {sources.length} sources retrieved · {citedCount} directly cited
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
            aria-label="Close sources panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {sources.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">
              No evidence chunks available for this view.
            </div>
          ) : (
            sources.map((source) => (
              <CitationCard
                key={`${source.paper_id}-${source.chunk_id}-${source.source_id}`}
                source={source}
                defaultExpanded={source.is_cited}
              />
            ))
          )}
        </div>

        <div className="p-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-500 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Every citation maps to an exact extracted PDF page stored in the database.
          </span>
        </div>
      </div>
    </div>
  )
}
