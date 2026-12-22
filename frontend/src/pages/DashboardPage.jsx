import React from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  FileText,
  MessageSquare,
  Scale,
  Lightbulb,
  Upload,
  ArrowRight,
  Database,
  Layers,
  Sparkles,
} from 'lucide-react'
import { api } from '../services/api'
import { StatusBadge } from '../components/StatusBadge'
import { EmptyState } from '../components/EmptyState'
import { ErrorMessage } from '../components/ErrorMessage'

export const DashboardPage = () => {
  const context = useOutletContext()
  const onOpenUpload = context?.onOpenUpload || (() => {})

  const {
    data: papersData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['papers', 10, 0],
    queryFn: () => api.getPapers(10, 0),
  })

  const papers = papersData?.items || []
  const totalPapers = papersData?.total || 0

  const totalPages = papers.reduce((sum, p) => sum + (p.page_count || 0), 0)
  const totalChunks = papers.reduce((sum, p) => sum + (p.chunk_count || 0), 0)
  const totalEmbedded = papers.reduce((sum, p) => sum + (p.embedded_chunk_count || 0), 0)

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 rounded-2xl p-6 lg:p-8 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
            Academic Research Intelligence
          </h1>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            Upload scientific papers, extract page-indexed text, query literature with precise citations,
            synthesize methodologies, and uncover evidence-grounded research opportunities.
          </p>
          <div className="mt-5 flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 shadow-xs transition-colors"
            >
              <Upload className="w-4 h-4 text-indigo-600" />
              <span>Upload PDF Document</span>
            </button>
            <Link
              to="/chat"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-xs transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Ask Questions</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Error state */}
      {isError && (
        <ErrorMessage
          error={error instanceof Error ? error : 'Failed to fetch papers from backend.'}
          onRetry={() => refetch()}
        />
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium uppercase font-mono tracking-wider">
              Stored Papers
            </span>
            <FileText className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {isLoading ? '...' : totalPapers}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Uploaded and indexed</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium uppercase font-mono tracking-wider">
              Total Pages
            </span>
            <Layers className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {isLoading ? '...' : totalPages}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Page-level citation fidelity</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium uppercase font-mono tracking-wider">
              Text Chunks
            </span>
            <Database className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {isLoading ? '...' : totalChunks}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Sliding-window partitions</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium uppercase font-mono tracking-wider">
              Vectors Indexed
            </span>
            <Sparkles className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {isLoading ? '...' : totalEmbedded}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">384-d pgvector embeddings</p>
        </div>
      </div>

      {/* Quick Action Feature Grid */}
      <div>
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
          Research Capabilities
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/chat"
            className="group p-4 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all"
          >
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <MessageSquare className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 flex items-center justify-between">
              <span>Grounded Q&amp;A</span>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
            </h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Ask natural-language questions and receive evidence-based answers with page citations.
            </p>
          </Link>

          <Link
            to="/summarize"
            className="group p-4 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all"
          >
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <FileText className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 flex items-center justify-between">
              <span>Paper Summary</span>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
            </h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Hierarchical map-reduce summarization with objective, methodology, and findings.
            </p>
          </Link>

          <Link
            to="/compare"
            className="group p-4 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all"
          >
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Scale className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 flex items-center justify-between">
              <span>Multi-Paper Compare</span>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
            </h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Synthesize 2–5 papers across methodologies, results, and conflicting conclusions.
            </p>
          </Link>

          <Link
            to="/gaps"
            className="group p-4 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all"
          >
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Lightbulb className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 flex items-center justify-between">
              <span>Research Gaps</span>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
            </h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Uncover open research questions and calibrated opportunities from the corpus.
            </p>
          </Link>
        </div>
      </div>

      {/* Recent Uploads Table / Empty State */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-semibold text-sm text-slate-900">Recent Papers</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest papers processed in your research collection
            </p>
          </div>
          {papers.length > 0 && (
            <Link
              to="/library"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              <span>View All ({totalPapers})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            <div className="w-5 h-5 border-2 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin mx-auto mb-2" />
            Loading research collection...
          </div>
        ) : papers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title="No Research Papers Found"
              description="Upload your first academic PDF to enable grounded AI search, summarization, and comparative analysis."
              actionLabel="Upload PDF Document"
              onAction={onOpenUpload}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Paper Title / Filename</th>
                  <th className="px-4 py-3">Pages</th>
                  <th className="px-4 py-3">Chunks</th>
                  <th className="px-4 py-3">Embedding Status</th>
                  <th className="px-4 py-3">Uploaded</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {papers.slice(0, 5).map((paper) => (
                  <tr key={paper.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 min-w-[240px]">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                        <div className="truncate">
                          <p className="font-medium text-slate-900 truncate">
                            {paper.title || paper.original_filename}
                          </p>
                          {paper.title && (
                            <p className="text-[11px] text-slate-400 truncate">
                              {paper.original_filename}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{paper.page_count}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {paper.embedded_chunk_count} / {paper.chunk_count}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={paper.embedding_status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {new Date(paper.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/summarize?paperId=${paper.id}`}
                          className="px-2 py-1 text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 rounded font-medium"
                        >
                          Summarize
                        </Link>
                        <Link
                          to={`/analyze?paperId=${paper.id}`}
                          className="px-2 py-1 text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 rounded font-medium"
                        >
                          Analyze
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
