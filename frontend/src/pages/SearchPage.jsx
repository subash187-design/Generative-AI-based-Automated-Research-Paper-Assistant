import React, { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Search,
  FileText,
  Filter,
  HelpCircle,
  ArrowRight,
} from 'lucide-react'
import { api, ApiError } from '../services/api'
import { getStoredPreferences } from '../context/ThemeContext'
import { PaperSelector } from '../components/PaperSelector'
import { ErrorMessage } from '../components/ErrorMessage'
import { EmptyState } from '../components/EmptyState'

export const SearchPage = () => {
  const [query, setQuery] = useState('')
  const [topK, setTopK] = useState(() => getStoredPreferences().defaultTopK)
  const [selectedPaperIds, setSelectedPaperIds] = useState([])
  const [showFilters, setShowFilters] = useState(false)
  const [searchResponse, setSearchResponse] = useState(null)

  const { data: papersData } = useQuery({
    queryKey: ['papers', 100, 0],
    queryFn: () => api.getPapers(100, 0),
  })
  const papers = papersData?.items || []

  const searchMutation = useMutation({
    mutationFn: () =>
      api.search(query, topK, selectedPaperIds.length > 0 ? selectedPaperIds : undefined),
    onSuccess: (data) => {
      setSearchResponse(data)
    },
  })

  const handleSearch = (e) => {
    e.preventDefault()
    if (!query.trim() || searchMutation.isPending) return
    searchMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Search className="w-5 h-5 text-indigo-600" />
          Semantic Vector Search
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Perform high-dimensional cosine similarity search across extracted paper chunks using
          384-dimensional sentence embeddings.
        </p>
      </div>

      <form onSubmit={handleSearch} className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter concepts, research questions, or methodologies (e.g. 'residual learning ImageNet top-5 error')..."
              className="w-full pl-9 pr-4 py-2.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-xs"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-colors ${
              showFilters || selectedPaperIds.length > 0
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-4 h-4" />
            <span className="hidden sm:inline">Filters</span>
            {selectedPaperIds.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-bold">
                {selectedPaperIds.length}
              </span>
            )}
          </button>

          <button
            type="submit"
            disabled={!query.trim() || searchMutation.isPending}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-xs flex items-center gap-2"
          >
            {searchMutation.isPending ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Searching...</span>
              </>
            ) : (
              <span>Search</span>
            )}
          </button>
        </div>

        {showFilters && (
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4 animate-in fade-in duration-150">
            <PaperSelector
              papers={papers}
              selectedIds={selectedPaperIds}
              onChange={setSelectedPaperIds}
              mode="multiple"
              label="Restrict Search to Specific Papers"
              helperText="Leave empty to search across all uploaded papers in the collection."
            />

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-700">Top Results to Return (top_k)</label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={25}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="w-36 accent-indigo-600 cursor-pointer"
                />
                <span className="font-mono font-bold text-slate-900 w-6 text-right">{topK}</span>
              </div>
            </div>
          </div>
        )}
      </form>

      <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-lg text-xs text-indigo-950 flex items-start gap-2">
        <HelpCircle className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold">Similarity Metric:</span> The backend computes cosine distance
          using <code className="bg-indigo-100/70 px-1 py-0.5 rounded font-mono">pgvector</code> and converts it to a
          normalized similarity score between 0.0 and 1.0 (1 - cosine distance). Higher scores
          indicate greater semantic proximity.
        </div>
      </div>

      {searchMutation.isError && (
        <ErrorMessage
          error={
            searchMutation.error instanceof ApiError
              ? searchMutation.error.detail
              : searchMutation.error.message
          }
          onRetry={() => searchMutation.mutate()}
        />
      )}

      {searchResponse && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Found <strong className="text-slate-800">{searchResponse.total_results}</strong>{' '}
              semantically relevant passage{searchResponse.total_results !== 1 ? 's' : ''} for "
              <em className="text-slate-700">{searchResponse.query}</em>"
            </span>
          </div>

          {searchResponse.results.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No Semantically Matching Chunks"
              description="No passages satisfied the minimum similarity threshold. Try broadening your query or selecting additional papers."
            />
          ) : (
            <div className="space-y-3">
              {searchResponse.results.map((result, index) => (
                <div
                  key={result.chunk_id}
                  className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs hover:border-indigo-300 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-mono text-[11px] font-bold flex items-center justify-center">
                        #{index + 1}
                      </span>
                      <span className="font-semibold text-slate-900 text-xs flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        {result.paper_title || result.original_filename}
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600">
                        Page {result.page_number}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        Chunk #{result.chunk_index}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-slate-400">Cosine Similarity:</span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold font-mono bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {result.similarity_score.toFixed(4)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed font-serif bg-slate-50 p-3 rounded-lg border border-slate-100">
                    {result.text}
                  </p>

                  <div className="mt-3 flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                    <span className="text-[11px] text-slate-400 font-mono truncate max-w-sm">
                      Paper UUID: {result.paper_id}
                    </span>
                    <Link
                      to={`/chat?paperId=${result.paper_id}`}
                      className="text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1"
                    >
                      <span>Ask question about this paper</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
