import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Microscope,
  Sparkles,
  BookOpen,
  FlaskConical,
  BarChart3,
  AlertTriangle,
  Award,
  HelpCircle,
  ShieldAlert,
} from 'lucide-react'
import { api, ApiError } from '../services/api'
import { PaperSelector } from '../components/PaperSelector'
import { MarkdownView } from '../components/MarkdownView'
import { SourceDrawer } from '../components/SourceDrawer'
import { ErrorMessage } from '../components/ErrorMessage'

const ANALYSIS_TYPES = [
  {
    type: 'methodology',
    label: 'Methodology & Design',
    icon: FlaskConical,
    description: 'Algorithmic formulations, mathematical models, and architectural innovations.',
  },
  {
    type: 'results',
    label: 'Empirical Results',
    icon: BarChart3,
    description: 'Quantitative metrics, benchmark evaluations, and baseline improvements.',
  },
  {
    type: 'limitations',
    label: 'Limitations & Validity',
    icon: AlertTriangle,
    description: 'Separates explicit author-reported limitations from inferred threats.',
  },
  {
    type: 'contributions',
    label: 'Contributions',
    icon: Award,
    description: 'Theoretical, empirical, and applied contributions to the field.',
  },
]

export const AnalyzePage = () => {
  const [searchParams] = useSearchParams()
  const initialPaperId = searchParams.get('paperId')

  const [selectedPaperIds, setSelectedPaperIds] = useState(
    initialPaperId ? [initialPaperId] : []
  )
  const [activeType, setActiveType] = useState('methodology')
  const [analysisData, setAnalysisData] = useState(null)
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

  const analyzeMutation = useMutation({
    mutationFn: () => api.analyze(selectedPaperIds[0], activeType),
    onSuccess: (data) => {
      setAnalysisData(data)
    },
  })

  const handleAnalyze = (e) => {
    e.preventDefault()
    if (selectedPaperIds.length === 0 || analyzeMutation.isPending) return
    analyzeMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Microscope className="w-5 h-5 text-indigo-600" />
          Methodology &amp; Results Deep Analysis
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Perform targeted examination of research methodology, quantitative findings, contributions,
          and strictly separated author vs. inferred limitations.
        </p>
      </div>

      <form onSubmit={handleAnalyze} className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4">
        <PaperSelector
          papers={papers}
          selectedIds={selectedPaperIds}
          onChange={setSelectedPaperIds}
          mode="single"
          label="Choose Paper for Examination"
          helperText="Select a paper from your library."
        />

        <div className="pt-2 border-t border-slate-100">
          <label className="text-xs font-semibold text-slate-700 block mb-2">
            Analysis Dimension
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {ANALYSIS_TYPES.map((t) => {
              const Icon = t.icon
              const isSelected = activeType === t.type
              return (
                <div
                  key={t.type}
                  onClick={() => setActiveType(t.type)}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-indigo-50/80 border-indigo-400 ring-1 ring-indigo-200 text-indigo-950'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Icon
                      className={`w-4 h-4 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`}
                    />
                    <span className="font-semibold text-xs">{t.label}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">{t.description}</p>
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={selectedPaperIds.length === 0 || analyzeMutation.isPending}
            className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs flex items-center gap-2 transition-colors"
          >
            {analyzeMutation.isPending ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Running Deep Analysis...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Analyze {activeType.toUpperCase()}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {analyzeMutation.isError && (
        <ErrorMessage
          error={
            analyzeMutation.error instanceof ApiError
              ? analyzeMutation.error.detail
              : analyzeMutation.error.message
          }
          onRetry={() => analyzeMutation.mutate()}
        />
      )}

      {analysisData && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                {analysisData.analysis_type}
              </span>
              <h3 className="font-bold text-sm text-slate-900 mt-1">
                {analysisData.paper_title || analysisData.original_filename}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsSourceDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors self-start sm:self-auto"
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              <span>Evidence Sources ({analysisData.sources.length})</span>
            </button>
          </div>

          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Analytical Synthesis
            </h4>
            <MarkdownView
              content={analysisData.summary}
              onCitationClick={() => setIsSourceDrawerOpen(true)}
            />
          </div>

          {analysisData.analysis_type === 'limitations' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-white rounded-xl border border-amber-200 shadow-xs space-y-2.5">
                <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Author-Reported Limitations
                </h4>
                <p className="text-[11px] text-slate-500">
                  Constraints explicitly acknowledged by the authors in the published paper.
                </p>
                {analysisData.author_reported_limitations &&
                analysisData.author_reported_limitations.length > 0 ? (
                  <ul className="space-y-2 text-xs text-slate-700">
                    {analysisData.author_reported_limitations.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 bg-amber-50/50 p-2 rounded">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                        <MarkdownView
                          content={item}
                          onCitationClick={() => setIsSourceDrawerOpen(true)}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-400 italic">No explicit author limitations found.</p>
                )}
              </div>

              <div className="p-4 bg-white rounded-xl border border-indigo-200 shadow-xs space-y-2.5">
                <h4 className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-indigo-600" />
                  Inferred Methodological Constraints
                </h4>
                <p className="text-[11px] text-slate-500">
                  Potential threats or unaddressed assumptions derived from comparative methodology.
                </p>
                {analysisData.inferred_limitations &&
                analysisData.inferred_limitations.length > 0 ? (
                  <div className="space-y-3">
                    {analysisData.inferred_limitations.map((lim, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 bg-indigo-50/40 rounded-lg border border-indigo-100 text-xs space-y-1"
                      >
                        <p className="font-semibold text-indigo-950">{lim.description}</p>
                        <p className="text-slate-600 text-[11px]">{lim.reasoning}</p>
                        {lim.supporting_sources && lim.supporting_sources.length > 0 && (
                          <div className="flex items-center gap-1 pt-1">
                            <span className="text-[10px] text-slate-400">Sources:</span>
                            {lim.supporting_sources.map((src) => (
                              <button
                                key={src}
                                type="button"
                                onClick={() => setIsSourceDrawerOpen(true)}
                                className="px-1 py-0.2 rounded text-[10px] font-mono font-bold bg-white text-indigo-700 border border-indigo-200"
                              >
                                [{src}]
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No inferred limitations identified.</p>
                )}
              </div>
            </div>
          )}

          {analysisData.findings && Object.keys(analysisData.findings).length > 0 && (
            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Detailed Analytical Findings
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {Object.entries(analysisData.findings).map(([key, val]) => (
                  <div key={key} className="p-3 bg-slate-50 rounded-lg border border-slate-200/60">
                    <span className="font-semibold text-slate-800 capitalize block mb-1">
                      {key.replace(/_/g, ' ')}
                    </span>
                    {typeof val === 'string' ? (
                      <MarkdownView
                        content={val}
                        onCitationClick={() => setIsSourceDrawerOpen(true)}
                      />
                    ) : Array.isArray(val) ? (
                      <ul className="list-disc list-inside space-y-1 text-slate-600">
                        {val.map((item, i) => (
                          <li key={i}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
                        ))}
                      </ul>
                    ) : (
                      <pre className="text-[11px] font-mono text-slate-700 overflow-x-auto whitespace-pre-wrap">
                        {JSON.stringify(val, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {analysisData.uncertainty_or_missing_info &&
            analysisData.uncertainty_or_missing_info.length > 0 && (
              <div className="p-4 bg-slate-100 rounded-xl text-xs text-slate-600 space-y-1">
                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                  Unreported Details or Analytical Uncertainty:
                </span>
                <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-500">
                  {analysisData.uncertainty_or_missing_info.map((info, idx) => (
                    <li key={idx}>{info}</li>
                  ))}
                </ul>
              </div>
            )}
        </div>
      )}

      <SourceDrawer
        isOpen={isSourceDrawerOpen}
        onClose={() => setIsSourceDrawerOpen(false)}
        sources={analysisData?.sources || []}
        title="Analysis Evidence Chunks"
      />
    </div>
  )
}
