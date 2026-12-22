import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  FileText,
  Sparkles,
  Copy,
  Check,
  BookOpen,
  Layers,
  Target,
  FlaskConical,
  BarChart3,
  Award,
  AlertTriangle,
  Compass,
} from 'lucide-react'
import { api, ApiError } from '../services/api'
import { getStoredPreferences } from '../context/ThemeContext'
import { PaperSelector } from '../components/PaperSelector'
import { MarkdownView } from '../components/MarkdownView'
import { SourceDrawer } from '../components/SourceDrawer'
import { ErrorMessage } from '../components/ErrorMessage'

export const SummarizePage = () => {
  const [searchParams] = useSearchParams()
  const initialPaperId = searchParams.get('paperId')

  const [selectedPaperIds, setSelectedPaperIds] = useState(
    initialPaperId ? [initialPaperId] : []
  )
  const [detailLevel, setDetailLevel] = useState(() => getStoredPreferences().defaultSummaryDetail)
  const [summaryData, setSummaryData] = useState(null)
  const [copied, setCopied] = useState(false)
  const [isSourceDrawerOpen, setIsSourceDrawerOpen] = useState(false)

  const { data: papersData } = useQuery({
    queryKey: ['papers', 100, 0],
    queryFn: () => api.getPapers(100, 0),
  })
  const papers = papersData?.items || []

  useEffect(() => {
    if (initialPaperId && !selectedPaperIds.includes(initialPaperId)) {
      setSelectedPaperIds([initialPaperId])
    }
  }, [initialPaperId])

  const summarizeMutation = useMutation({
    mutationFn: () => api.summarize(selectedPaperIds[0], detailLevel),
    onSuccess: (data) => {
      setSummaryData(data)
    },
  })

  const handleGenerate = (e) => {
    e.preventDefault()
    if (selectedPaperIds.length === 0 || summarizeMutation.isPending) return
    summarizeMutation.mutate()
  }

  const handleCopy = () => {
    if (!summaryData) return
    const textToCopy = `Title: ${summaryData.paper_title || summaryData.original_filename}\n\nExecutive Summary:\n${summaryData.summary}\n\nSections:\n- Problem Motivation: ${summaryData.sections.problem_motivation || 'Not reported'}\n- Objectives: ${summaryData.sections.objectives || 'Not reported'}\n- Methodology: ${summaryData.sections.methodology || 'Not reported'}\n- Findings: ${summaryData.sections.findings_results || 'Not reported'}\n- Limitations: ${summaryData.sections.limitations || 'Not reported'}`
    navigator.clipboard.writeText(textToCopy)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const sections = summaryData?.sections

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-600" />
          Academic Paper Summarization
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Generate structured, evidence-grounded summaries with section breakdowns and exact page citations.
          Supports hierarchical map-reduce for long papers.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4">
        <PaperSelector
          papers={papers}
          selectedIds={selectedPaperIds}
          onChange={setSelectedPaperIds}
          mode="single"
          label="Choose Paper to Summarize"
          helperText="Select a paper from your library."
        />

        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700">Detail Level:</span>
            {['brief', 'standard', 'detailed'].map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDetailLevel(level)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize border transition-colors ${
                  detailLevel === level
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {level}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={selectedPaperIds.length === 0 || summarizeMutation.isPending}
            className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs flex items-center justify-center gap-2 transition-colors self-end sm:self-auto"
          >
            {summarizeMutation.isPending ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Synthesizing Summary...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Structured Summary</span>
              </>
            )}
          </button>
        </div>
      </form>

      {summarizeMutation.isError && (
        <ErrorMessage
          error={
            summarizeMutation.error instanceof ApiError
              ? summarizeMutation.error.detail
              : summarizeMutation.error.message
          }
          onRetry={() => summarizeMutation.mutate()}
        />
      )}

      {summaryData && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-900">
                  {summaryData.paper_title || summaryData.original_filename}
                </span>
                {summaryData.processing_metadata?.strategy && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <Layers className="w-3 h-3" />
                    Strategy: {summaryData.processing_metadata.strategy}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                {summaryData.sources.length} evidence sources cited
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSourceDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                <span>View Sources ({summaryData.sources.length})</span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Executive Synthesis
            </h3>
            <MarkdownView
              content={summaryData.summary}
              onCitationClick={() => setIsSourceDrawerOpen(true)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sections?.problem_motivation && (
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-indigo-500" />
                  Problem &amp; Motivation
                </h4>
                <MarkdownView
                  content={sections.problem_motivation}
                  onCitationClick={() => setIsSourceDrawerOpen(true)}
                />
              </div>
            )}

            {sections?.objectives && (
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-indigo-500" />
                  Research Objectives
                </h4>
                <MarkdownView
                  content={sections.objectives}
                  onCitationClick={() => setIsSourceDrawerOpen(true)}
                />
              </div>
            )}

            {sections?.methodology && (
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <FlaskConical className="w-4 h-4 text-indigo-500" />
                  Methodology &amp; Design
                </h4>
                <MarkdownView
                  content={sections.methodology}
                  onCitationClick={() => setIsSourceDrawerOpen(true)}
                />
              </div>
            )}

            {sections?.dataset_experiments && (
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-indigo-500" />
                  Datasets &amp; Experimental Setup
                </h4>
                <MarkdownView
                  content={sections.dataset_experiments}
                  onCitationClick={() => setIsSourceDrawerOpen(true)}
                />
              </div>
            )}

            {sections?.findings_results && (
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-indigo-500" />
                  Empirical Findings &amp; Results
                </h4>
                <MarkdownView
                  content={sections.findings_results}
                  onCitationClick={() => setIsSourceDrawerOpen(true)}
                />
              </div>
            )}

            {sections?.limitations && (
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Author-Stated Limitations
                </h4>
                <MarkdownView
                  content={sections.limitations}
                  onCitationClick={() => setIsSourceDrawerOpen(true)}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <SourceDrawer
        isOpen={isSourceDrawerOpen}
        onClose={() => setIsSourceDrawerOpen(false)}
        sources={summaryData?.sources || []}
        title="Summary Evidence & Page Citations"
      />
    </div>
  )
}
