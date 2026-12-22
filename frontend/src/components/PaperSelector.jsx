import React, { useState } from 'react'
import { FileText, Check, Search, X } from 'lucide-react'

export const PaperSelector = ({
  papers,
  selectedIds,
  onChange,
  mode = 'multiple',
  min,
  max,
  label = 'Select Research Papers',
  helperText,
  disabled = false,
  maxHeightClass = 'max-h-56',
}) => {
  const [searchTerm, setSearchTerm] = useState('')

  const filteredPapers = papers.filter((p) => {
    const titleMatch = p.title?.toLowerCase().includes(searchTerm.toLowerCase())
    const filenameMatch = p.original_filename.toLowerCase().includes(searchTerm.toLowerCase())
    return titleMatch || filenameMatch
  })

  const togglePaper = (id) => {
    if (disabled) return

    if (mode === 'single') {
      onChange(selectedIds.includes(id) ? [] : [id])
      return
    }

    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id))
    } else {
      if (max && selectedIds.length >= max) {
        return
      }
      onChange([...selectedIds, id])
    }
  }

  const selectAll = () => {
    if (disabled) return
    const ids = papers.slice(0, max || papers.length).map((p) => p.id)
    onChange(ids)
  }

  const clearAll = () => {
    if (disabled) return
    onChange([])
  }

  const selectedCount = selectedIds.length
  const isMinSatisfied = min ? selectedCount >= min : true
  const isMaxReached = max ? selectedCount >= max : false

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <label className="text-xs font-semibold text-slate-800 uppercase tracking-wider block">
            {label}
            {mode === 'multiple' && min && max && (
              <span className="text-slate-500 font-normal normal-case ml-1.5">
                ({min} to {max} required)
              </span>
            )}
          </label>
          {helperText && <p className="text-xs text-slate-500 mt-0.5">{helperText}</p>}
        </div>

        {mode === 'multiple' && papers.length > 0 && !disabled && (
          <div className="flex items-center gap-2 text-xs">
            {selectedCount > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-slate-500 hover:text-slate-700 underline"
              >
                Clear
              </button>
            )}
            {selectedCount < (max || papers.length) && (
              <button
                type="button"
                onClick={selectAll}
                className="text-indigo-600 hover:text-indigo-800 font-medium"
              >
                Select {max ? `First ${max}` : 'All'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Search Filter */}
      {papers.length > 4 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search papers by title or filename..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            disabled={disabled}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
          />
        </div>
      )}

      {/* Selected Pills */}
      {selectedCount > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {selectedIds.map((id) => {
            const paper = papers.find((p) => p.id === id)
            if (!paper) return null
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-800 border border-indigo-200"
              >
                <FileText className="w-3 h-3 text-indigo-500 shrink-0" />
                <span className="max-w-[200px] truncate">
                  {paper.title || paper.original_filename}
                </span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => togglePaper(id)}
                    className="hover:text-indigo-950 p-0.5 rounded-full"
                    aria-label="Remove paper"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            )
          })}
        </div>
      )}

      {/* Paper List */}
      <div className={`${maxHeightClass} overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 bg-white`}>
        {filteredPapers.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500">
            {papers.length === 0
              ? 'No papers uploaded yet. Upload a PDF first.'
              : 'No papers matching search query.'}
          </div>
        ) : (
          filteredPapers.map((paper) => {
            const isSelected = selectedIds.includes(paper.id)
            const isRowDisabled = disabled || (!isSelected && isMaxReached && mode === 'multiple')

            return (
              <div
                key={paper.id}
                onClick={() => !isRowDisabled && togglePaper(paper.id)}
                className={`flex items-center justify-between p-2.5 text-xs transition-colors cursor-pointer select-none ${
                  isSelected
                    ? 'bg-indigo-50/70 text-indigo-950 font-medium'
                    : isRowDisabled
                      ? 'opacity-40 cursor-not-allowed bg-slate-50'
                      : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <div className="truncate">
                    <p className="truncate font-medium text-slate-800">
                      {paper.title || paper.original_filename}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {paper.page_count} pages · {paper.chunk_count} chunks ·{' '}
                      {paper.original_filename}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 text-[10px] text-slate-400 uppercase font-mono">
                  {paper.embedding_status}
                </span>
              </div>
            )
          })
        )}
      </div>

      {mode === 'multiple' && min && (
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
          <span className={!isMinSatisfied ? 'text-amber-700 font-medium' : 'text-slate-500'}>
            Selected {selectedCount} of {max || 'any'} paper{selectedCount !== 1 ? 's' : ''}
            {!isMinSatisfied && ` (at least ${min} required)`}
          </span>
          {isMaxReached && (
            <span className="text-slate-500 font-medium">Maximum limit reached ({max})</span>
          )}
        </div>
      )}
    </div>
  )
}
