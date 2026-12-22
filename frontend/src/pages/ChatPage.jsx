import React, { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Send,
  Sparkles,
  BookOpen,
  AlertTriangle,
  Bot,
  User,
  Filter,
  RotateCcw,
  Info,
  X,
  ChevronDown,
  ChevronUp,
  Layers,
  Check,
} from 'lucide-react'
import { api, ApiError } from '../services/api'
import { getStoredPreferences } from '../context/ThemeContext'
import { MarkdownView } from '../components/MarkdownView'
import { SourceDrawer } from '../components/SourceDrawer'
import { PaperSelector } from '../components/PaperSelector'
import { ErrorMessage } from '../components/ErrorMessage'

const EXAMPLE_QUESTIONS = [
  'What is the primary architectural contribution or methodology proposed in this work?',
  'What datasets, benchmarks, and experimental metrics were evaluated?',
  'What are the main quantitative findings and baseline comparisons?',
  'What limitations or threats to validity did the authors explicitly acknowledge?',
]

export const ChatPage = () => {
  const [searchParams] = useSearchParams()
  const initialPaperId = searchParams.get('paperId')

  const [question, setQuestion] = useState('')
  const [topK, setTopK] = useState(() => getStoredPreferences().defaultTopK)
  const [selectedPaperIds, setSelectedPaperIds] = useState(
    initialPaperId ? [initialPaperId] : []
  )
  const [showFilterPanel, setShowFilterPanel] = useState(false)
  const [messages, setMessages] = useState([])
  const [activeSources, setActiveSources] = useState(null)
  const [isSourceDrawerOpen, setIsSourceDrawerOpen] = useState(false)

  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const { data: papersData } = useQuery({
    queryKey: ['papers', 100, 0],
    queryFn: () => api.getPapers(100, 0),
  })
  const papers = papersData?.items || []
  const selectedPapers = papers.filter((p) => selectedPaperIds.includes(p.id))

  useEffect(() => {
    if (initialPaperId && !selectedPaperIds.includes(initialPaperId)) {
      setSelectedPaperIds([initialPaperId])
    }
  }, [initialPaperId])

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages])

  const askMutation = useMutation({
    mutationFn: (text) =>
      api.askQuestion(text, topK, selectedPaperIds.length > 0 ? selectedPaperIds : undefined),
    onSuccess: (data) => {
      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        sources: data.sources,
        insufficient_evidence: data.insufficient_evidence,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        paper_ids: data.paper_ids || undefined,
      }
      setMessages((prev) => [...prev, assistantMessage])
      setQuestion('')
    },
  })

  useEffect(() => {
    if (askMutation.isPending || askMutation.isError) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [askMutation.isPending, askMutation.isError])

  const handleSubmit = (e) => {
    if (e) e.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || askMutation.isPending) return

    setShowFilterPanel(false)

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    setMessages((prev) => [...prev, userMessage])
    askMutation.mutate(trimmed)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleCitationClick = (_sourceId, sources) => {
    if (!sources || sources.length === 0) return
    setActiveSources(sources)
    setIsSourceDrawerOpen(true)
  }

  const handleClearChat = () => {
    setMessages([])
    askMutation.reset()
  }

  return (
    <div className="flex flex-col h-[calc(100vh-6.5rem)] min-h-[520px]">
      <div className="flex items-center justify-between pb-2 border-b border-slate-200 shrink-0">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            AI Research Chat
          </h1>
          <p className="text-xs text-slate-500">
            Answers strictly grounded in your uploaded papers with verified page-level citations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilterPanel(!showFilterPanel)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showFilterPanel
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : selectedPaperIds.length > 0
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>
              {selectedPaperIds.length > 0
                ? `${selectedPaperIds.length} Paper${selectedPaperIds.length > 1 ? 's' : ''} Filtered`
                : 'Filter Papers'}
            </span>
            {showFilterPanel ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
              title="Clear conversation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-100/80 rounded-lg text-xs text-slate-600 border border-slate-200/90 my-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
          <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span className="font-semibold text-slate-700 shrink-0">Scope:</span>
          {selectedPaperIds.length === 0 ? (
            <span className="text-slate-500 truncate">Entire Library (All {papers.length} Papers)</span>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
              <span className="font-medium text-indigo-700 truncate">
                {selectedPapers.map((p) => p.title || p.original_filename).join(', ') ||
                  `${selectedPaperIds.length} paper(s)`}
              </span>
              <button
                type="button"
                onClick={() => setSelectedPaperIds([])}
                className="text-slate-400 hover:text-red-600 p-0.5 rounded-full hover:bg-slate-200 shrink-0 transition-colors"
                title="Clear paper filter"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0 pl-2">
          <span className="text-[11px] text-slate-500 font-mono">
            top_k: <strong className="text-slate-700">{topK}</strong>
          </span>
          <button
            type="button"
            onClick={() => setShowFilterPanel(!showFilterPanel)}
            className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 underline"
          >
            {showFilterPanel ? 'Hide Filters' : 'Change Scope'}
          </button>
        </div>
      </div>

      {showFilterPanel && (
        <div className="p-3 mb-2 bg-white rounded-xl border border-indigo-200 shadow-md text-xs animate-in slide-in-from-top-2 duration-150 shrink-0">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-indigo-600" />
              Configure Query Target &amp; Retrieval Depth
            </span>
            <button
              type="button"
              onClick={() => setShowFilterPanel(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium transition-colors"
            >
              <Check className="w-3.5 h-3.5 text-indigo-600" />
              <span>Done</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
            <div className="md:col-span-2">
              <PaperSelector
                papers={papers}
                selectedIds={selectedPaperIds}
                onChange={setSelectedPaperIds}
                mode="multiple"
                label="Scope Query to Specific Papers"
                helperText="Leave empty to retrieve context from all papers in the library."
                maxHeightClass="max-h-36"
              />
            </div>
            <div className="space-y-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Context Chunks Retrieved (top_k)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={topK}
                    onChange={(e) => setTopK(Number(e.target.value))}
                    className="flex-1 accent-indigo-600 cursor-pointer"
                  />
                  <span className="font-mono font-bold text-slate-800 w-6 text-right">
                    {topK}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Configures the number of semantically closest text passages assembled into context.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto py-3 space-y-4 px-1">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 shadow-xs">
              <Bot className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              Evidence-Grounded Question Answering
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Ask anything about your uploaded literature. Answers cite exact source pages and never
              fabricate claims beyond your document collection.
            </p>

            <div className="w-full mt-6 space-y-2 text-left">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Suggested Example Questions:
              </span>
              {EXAMPLE_QUESTIONS.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setQuestion(q)
                    inputRef.current?.focus()
                  }}
                  className="w-full p-2.5 bg-white hover:bg-indigo-50/50 border border-slate-200 hover:border-indigo-300 rounded-lg text-xs text-slate-700 text-left transition-colors flex items-center justify-between group"
                >
                  <span className="truncate pr-2">{q}</span>
                  <Sparkles className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 text-sm ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 shadow-xs ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-xs'
                    : 'bg-white border border-slate-200 rounded-tl-xs text-slate-800'
                }`}
              >
                {msg.insufficient_evidence && (
                  <div className="mb-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      The uploaded documents do not contain sufficient evidence to fully address this query.
                    </span>
                  </div>
                )}

                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                ) : (
                  <MarkdownView
                    content={msg.content}
                    onCitationClick={(sourceId) => handleCitationClick(sourceId, msg.sources)}
                  />
                )}

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSources(msg.sources || [])
                        setIsSourceDrawerOpen(true)
                      }}
                      className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-800"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{msg.sources.length} Sources Retrieved</span>
                    </button>

                    <div className="flex items-center gap-1 flex-wrap">
                      {msg.sources.map((s) => (
                        <button
                          key={s.source_id}
                          type="button"
                          onClick={() => {
                            setActiveSources(msg.sources || [])
                            setIsSourceDrawerOpen(true)
                          }}
                          className={`px-1.5 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                            s.is_cited
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-700 font-bold'
                              : 'bg-slate-50 border-slate-200 text-slate-500'
                          }`}
                          title={`Page ${s.page_number} (${s.paper_title || s.original_filename})`}
                        >
                          [{s.source_id}] p.{s.page_number}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  className={`text-[10px] mt-1.5 ${
                    msg.role === 'user' ? 'text-indigo-200 text-right' : 'text-slate-400'
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))
        )}

        {askMutation.isPending && (
          <div className="flex gap-3 text-sm justify-start">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-xs px-4 py-3 shadow-xs flex items-center gap-2 text-xs text-slate-500">
              <div className="w-3.5 h-3.5 border-2 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin" />
              <span>Searching vector database and generating grounded answer...</span>
            </div>
          </div>
        )}

        {askMutation.isError && (
          <ErrorMessage
            error={
              askMutation.error instanceof ApiError
                ? askMutation.error.detail
                : askMutation.error.message
            }
            onRetry={() => handleSubmit()}
          />
        )}

        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="pt-2 shrink-0">
        <div className="relative bg-white border border-slate-300 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 rounded-xl shadow-xs p-2">
          <textarea
            ref={inputRef}
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about the papers (e.g. 'What is the attention formula?'). Press Enter to submit..."
            disabled={askMutation.isPending}
            className="w-full text-xs text-slate-800 placeholder-slate-400 resize-none focus:outline-none pr-10"
          />

          <div className="flex items-center justify-between pt-1 border-t border-slate-100">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Info className="w-3 h-3" />
              <span>Shift + Enter for new line · Answers include page citations</span>
            </div>

            <button
              type="submit"
              disabled={!question.trim() || askMutation.isPending}
              className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors shadow-xs"
              aria-label="Send question"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>

      <SourceDrawer
        isOpen={isSourceDrawerOpen}
        onClose={() => setIsSourceDrawerOpen(false)}
        sources={activeSources || []}
        title="Retrieved Context & Page Citations"
      />
    </div>
  )
}
