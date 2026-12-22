import React, { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Scale,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { api, ApiError } from '../services/api'
import { PaperSelector } from '../components/PaperSelector'
import { MarkdownView } from '../components/MarkdownView'
import { SourceDrawer } from '../components/SourceDrawer'
import { ErrorMessage } from '../components/ErrorMessage'

const DEFAULT_CRITERIA = [
  'Problem Formulation',
  'Methodology & Architecture',
  'Datasets & Sample Size',
  'Performance & Results',
  'Computational Efficiency',
  'Limitations & Threats',
]

export const ComparePage = () => {
  const [selectedPaperIds, setSelectedPaperIds] = useState([])
  const [selectedCriteria, setSelectedCriteria] = useState(DEFAULT_CRITERIA)
  const [compareData, setCompareData] = useState(null)
  const [isSourceDrawerOpen, setIsSourceDrawerOpen] = useState(false)

  const { data: papersData } = useQuery({
    queryKey: ['papers', 100, 0],
    queryFn: () => api.getPapers(100, 0),
  })
  const papers = papersData?.items || []

  const compareMutation = useMutation({
    mutationFn: () => api.compare(selectedPaperIds, selectedCriteria),
    onSuccess: (data) => {
      setCompareData(data)
    },
  })

  const handleCompare = (e) => {
    e.preventDefault()
    if (selectedPaperIds.length < 2 || compareMutation.isPending) return
    compareMutation.mutate()
  }

  const toggleCriterion = (criterion) => {
    if (selectedCriteria.includes(criterion)) {
      if (selectedCriteria.length > 1) {
        setSelectedCriteria(selectedCriteria.filter((c) => c !== criterion))
      }
    } else {
      setSelectedCriteria([...selectedCriteria, criterion])
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Scale className="w-5 h-5 text-indigo-600" />
          Multi-Paper Comparative Analysis
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Compare 2 to 5 research papers side by side across methodologies, datasets, empirical
          findings, and conflicting conclusions.
        </p>
      </div>

      <form onSubmit={handleCompare} className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4">
        <PaperSelector
          papers={papers}
          selectedIds={selectedPaperIds}
          onChange={setSelectedPaperIds}
          mode="multiple"
          min={2}
          max={5}
          label="Select 2 to 5 Papers for Comparison"
          helperText="A fair evidence budget (4 chunks per paper) is allocated to avoid bias towards longer documents."
        />

        <div className="pt-2 border-t border-slate-100">
          <label className="text-xs font-semibold text-slate-700 block mb-2">
            Comparison Criteria
          </label>
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_CRITERIA.map((criterion) => {
              const active = selectedCriteria.includes(criterion)
              return (
                <button
                  key={criterion}
                  type="button"
                  onClick={() => toggleCriterion(criterion)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {criterion}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={selectedPaperIds.length < 2 || compareMutation.isPending}
            className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs flex items-center gap-2 transition-colors"
          >
            {compareMutation.isPending ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Synthesizing Comparative Analysis...</span>
              </>
            ) : (
              <>
                <Scale className="w-4 h-4" />
                <span>Compare {selectedPaperIds.length} Papers</span>
              </>
            )}
          </button>
        </div>
      </form>

      {compareMutation.isError && (
        <ErrorMessage
          error={
            compareMutation.error instanceof ApiError
              ? compareMutation.error.detail
              : compareMutation.error.message
          }
          onRetry={() => compareMutation.mutate()}
        />
      )}

      {compareData && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900">
                Synthesis of {compareData.papers.length} Papers
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {compareData.papers.map((p) => p.title || p.original_filename).join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsSourceDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors self-start sm:self-auto"
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              <span>Evidence Sources ({compareData.sources.length})</span>
            </button>
          </div>

          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Comparative Overview
            </h4>
            <MarkdownView
              content={compareData.comparison_overview}
              onCitationClick={() => setIsSourceDrawerOpen(true)}
            />
          </div>

          {(compareData.similarities?.length > 0 || compareData.differences?.length > 0) && (
            <div
              className={`grid grid-cols-1 gap-4 ${
                compareData.similarities?.length > 0 && compareData.differences?.length > 0
                  ? 'md:grid-cols-2'
                  : ''
              }`}
            >
              {compareData.similarities?.length > 0 && (
                <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
                  <h4 className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Key Commonalities &amp; Similarities
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {compareData.similarities.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                        <MarkdownView
                          content={item}
                          onCitationClick={() => setIsSourceDrawerOpen(true)}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {compareData.differences?.length > 0 && (
                <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
                  <h4 className="text-xs font-bold text-indigo-800 flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-indigo-600" />
                    Primary Architectural &amp; Empirical Differences
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {compareData.differences.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                        <MarkdownView
                          content={item}
                          onCitationClick={() => setIsSourceDrawerOpen(true)}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {compareData.conflicting_findings.length > 0 && (
            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
              <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                Conflicting Findings / Divergent Empirical Conclusions
              </h4>
              <div className="space-y-3">
                {compareData.conflicting_findings.map((conflict, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-white border border-amber-200 rounded-lg text-xs space-y-2"
                  >
                    <div className="font-semibold text-slate-900">{conflict.topic}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 bg-slate-50 rounded border border-slate-100">
                        <span className="font-semibold text-slate-700 block">Paper A Finding:</span>
                        <p className="text-slate-600 mt-0.5">{conflict.paper_a_finding}</p>
                      </div>
                      <div className="p-2 bg-slate-50 rounded border border-slate-100">
                        <span className="font-semibold text-slate-700 block">Paper B Finding:</span>
                        <p className="text-slate-600 mt-0.5">{conflict.paper_b_finding}</p>
                      </div>
                    </div>
                    <p className="text-[11px] text-amber-800 pt-1">
                      <strong>Methodological Cause:</strong> {conflict.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {compareData.criteria_comparisons?.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-200">
                <h4 className="text-xs font-bold text-slate-900">
                  Detailed Dimension-by-Dimension Matrix
                </h4>
              </div>

              <div className="divide-y divide-slate-100">
                {compareData.criteria_comparisons.map((item, idx) => (
                  <div key={idx} className="p-4 space-y-2.5">
                    <div className="font-semibold text-sm text-indigo-950 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-indigo-600" />
                      {item.criterion}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                      {Object.entries(item.paper_findings).map(([paperId, finding]) => {
                        const paperMeta = compareData.papers.find((p) => p.paper_id === paperId)
                        const isNotReported = String(finding).toLowerCase().includes('not reported')

                        return (
                          <div
                            key={paperId}
                            className={`p-2.5 rounded-lg border ${
                              isNotReported
                                ? 'bg-slate-50 border-slate-200 text-slate-400'
                                : 'bg-white border-slate-200 text-slate-800'
                            }`}
                          >
                            <span className="text-[10px] font-bold text-slate-500 uppercase block truncate">
                              {paperMeta?.title || paperMeta?.original_filename || paperId}
                            </span>
                            <p className="text-xs mt-1 leading-relaxed">{finding}</p>
                          </div>
                        )
                      })}
                    </div>

                    <div className="text-xs text-slate-700 bg-indigo-50/40 p-2.5 rounded-lg border border-indigo-100/60 leading-relaxed">
                      <strong className="text-indigo-950">Synthesis: </strong>
                      <MarkdownView
                        content={item.synthesis}
                        onCitationClick={() => setIsSourceDrawerOpen(true)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {compareData.limitations_of_comparison.length > 0 && (
            <div className="p-4 bg-slate-100 rounded-xl text-xs text-slate-600 space-y-1.5">
              <span className="font-semibold text-slate-800 block">
                Comparison Scope &amp; Caveats:
              </span>
              <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-500">
                {compareData.limitations_of_comparison.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <SourceDrawer
        isOpen={isSourceDrawerOpen}
        onClose={() => setIsSourceDrawerOpen(false)}
        sources={compareData?.sources || []}
        title="Comparison Evidence & Cited Chunks"
      />
    </div>
  )
}
