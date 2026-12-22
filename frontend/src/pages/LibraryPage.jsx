import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useOutletContext } from 'react-router-dom'
import {
  FileText,
  Search,
  Upload,
  Trash2,
  RefreshCw,
  X,
  MessageSquare,
  Sparkles,
} from 'lucide-react'
import { api } from '../services/api'
import { StatusBadge } from '../components/StatusBadge'
import { EmptyState } from '../components/EmptyState'
import { ErrorMessage } from '../components/ErrorMessage'
import { DeleteConfirmModal } from '../components/DeleteConfirmModal'

export const LibraryPage = () => {
  const context = useOutletContext()
  const onOpenUpload = context?.onOpenUpload || (() => {})
  const queryClient = useQueryClient()

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedPaperForDetails, setSelectedPaperForDetails] = useState(null)
  const [paperToDelete, setPaperToDelete] = useState(null)

  const {
    data: papersData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['papers', 100, 0],
    queryFn: () => api.getPapers(100, 0),
  })

  const { data: chunksData, isLoading: chunksLoading } = useQuery({
    queryKey: ['paper-chunks', selectedPaperForDetails?.id],
    queryFn: () =>
      selectedPaperForDetails ? api.getPaperChunks(selectedPaperForDetails.id, 100, 0) : null,
    enabled: Boolean(selectedPaperForDetails),
  })

  const deleteMutation = useMutation({
    mutationFn: (paperId) => api.deletePaper(paperId),
    onSuccess: () => {
      setPaperToDelete(null)
      if (selectedPaperForDetails?.id === paperToDelete?.id) {
        setSelectedPaperForDetails(null)
      }
      queryClient.invalidateQueries({ queryKey: ['papers'] })
    },
  })

  const retryEmbedMutation = useMutation({
    mutationFn: (paperId) => api.retryEmbeddings(paperId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['papers'] })
      queryClient.invalidateQueries({ queryKey: ['paper-chunks'] })
    },
  })

  const papers = papersData?.items || []

  const filteredPapers = papers.filter((p) => {
    const term = searchTerm.toLowerCase()
    return (
      (p.title && p.title.toLowerCase().includes(term)) ||
      p.original_filename.toLowerCase().includes(term)
    )
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Research Library</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage your persistent paper collection, extracted text chunks, and embedding vectors.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors self-start sm:self-auto"
        >
          <Upload className="w-4 h-4" />
          <span>Upload PDF</span>
        </button>
      </div>

      {isError && (
        <ErrorMessage
          error={error instanceof Error ? error : 'Failed to fetch paper library.'}
          onRetry={() => refetch()}
        />
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search papers by title, keyword, or filename..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <div className="text-xs text-slate-500 px-1 self-center sm:self-auto">
          Showing {filteredPapers.length} of {papers.length} paper{papers.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            <div className="w-6 h-6 border-2 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin mx-auto mb-2" />
            Loading research papers from database...
          </div>
        ) : filteredPapers.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={FileText}
              title={papers.length === 0 ? 'Your library is empty' : 'No matching papers found'}
              description={
                papers.length === 0
                  ? 'Upload research papers in PDF format to start building your literature collection.'
                  : `No papers match the search query "${searchTerm}".`
              }
              actionLabel={papers.length === 0 ? 'Upload PDF Document' : undefined}
              onAction={papers.length === 0 ? onOpenUpload : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Title &amp; Filename</th>
                  <th className="px-4 py-3">Pages</th>
                  <th className="px-4 py-3">Chunks</th>
                  <th className="px-4 py-3">Embedding Status</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Uploaded</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPapers.map((paper) => (
                  <tr
                    key={paper.id}
                    onClick={() => setSelectedPaperForDetails(paper)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 min-w-[280px]">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                        <div className="truncate">
                          <p className="font-semibold text-slate-900 truncate">
                            {paper.title || paper.original_filename}
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono truncate">
                            {paper.original_filename}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-slate-600 font-mono">
                      {paper.extracted_page_count} / {paper.page_count}
                    </td>

                    <td className="px-4 py-3 text-slate-600 font-mono">
                      {paper.embedded_chunk_count} / {paper.chunk_count}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={paper.embedding_status} />
                        {paper.embedding_status !== 'completed' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              retryEmbedMutation.mutate(paper.id)
                            }}
                            disabled={retryEmbedMutation.isPending}
                            className="p-1 text-slate-400 hover:text-indigo-600 rounded"
                            title="Generate/Retry vector embeddings"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                      {(paper.file_size_bytes / (1024 * 1024)).toFixed(2)} MB
                    </td>

                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {new Date(paper.created_at).toLocaleDateString()}
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div
                        className="flex items-center justify-end gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          to={`/chat?paperId=${paper.id}`}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-md transition-colors"
                          title="Ask questions with grounded citations"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          to={`/summarize?paperId=${paper.id}`}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-md transition-colors"
                          title="Structured summary"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setPaperToDelete(paper)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                          title="Delete paper and chunks"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedPaperForDetails && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
          onClick={() => setSelectedPaperForDetails(null)}
        >
          <div
            className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-200 bg-slate-50">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded mb-1.5">
                    UUID: {selectedPaperForDetails.id}
                  </span>
                  <h3 className="font-bold text-base text-slate-900 leading-snug break-words">
                    {selectedPaperForDetails.title || selectedPaperForDetails.original_filename}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-mono">
                    {selectedPaperForDetails.original_filename}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPaperForDetails(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg"
                  aria-label="Close drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-mono uppercase block">Pages</span>
                  <span className="font-bold text-slate-800">
                    {selectedPaperForDetails.extracted_page_count} / {selectedPaperForDetails.page_count}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-mono uppercase block">Chunks</span>
                  <span className="font-bold text-slate-800">
                    {selectedPaperForDetails.chunk_count}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-mono uppercase block">Status</span>
                  <StatusBadge status={selectedPaperForDetails.embedding_status} className="mt-0.5" />
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-mono uppercase block">Size</span>
                  <span className="font-bold text-slate-800">
                    {(selectedPaperForDetails.file_size_bytes / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 pt-2 border-t border-slate-200/80">
                <Link
                  to={`/chat?paperId=${selectedPaperForDetails.id}`}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1.5 shadow-xs"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Ask in Chat</span>
                </Link>
                <Link
                  to={`/summarize?paperId=${selectedPaperForDetails.id}`}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Summarize</span>
                </Link>
                <Link
                  to={`/analyze?paperId=${selectedPaperForDetails.id}`}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Analyze</span>
                </Link>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Extracted Text Chunks ({chunksData?.items.length || 0})
              </h4>

              {chunksLoading ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <div className="w-5 h-5 border-2 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin mx-auto mb-2" />
                  Loading text chunks from storage...
                </div>
              ) : !chunksData || chunksData.items.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-8">
                  No text chunks found for this paper.
                </div>
              ) : (
                chunksData.items.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500 border-b border-slate-200/60 pb-1">
                      <span className="font-semibold text-indigo-700">
                        Chunk #{chunk.chunk_index} · Page {chunk.page_number}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {chunk.has_embedding ? 'Vector Indexed' : 'No Embedding'}
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed font-serif">{chunk.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(paperToDelete)}
        title="Delete Research Paper"
        message={`Are you sure you want to permanently delete "${
          paperToDelete?.title || paperToDelete?.original_filename
        }"? All extracted chunks and vector embeddings will be cascade deleted from storage.`}
        isDeleting={deleteMutation.isPending}
        onConfirm={() => paperToDelete && deleteMutation.mutate(paperToDelete.id)}
        onCancel={() => setPaperToDelete(null)}
      />
    </div>
  )
}
