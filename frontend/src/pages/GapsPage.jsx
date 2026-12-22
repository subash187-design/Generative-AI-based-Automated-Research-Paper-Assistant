import React, { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Lightbulb,
  Sparkles,
  BookOpen,
  Compass,
  HelpCircle,
  ArrowRight,
} from 'lucide-react'
import { api, ApiError } from '../services/api'
import { PaperSelector } from '../components/PaperSelector'
import { MarkdownView } from '../components/MarkdownView'
import { SourceDrawer } from '../components/SourceDrawer'
import { ErrorMessage } from '../components/ErrorMessage'

const FOCUS_AREAS_SUGGESTIONS = [
  'Evaluation Benchmarks & Metrics',
  'Low-Resource & Scalability Scenarios',
  'Cross-Modal Generalization',
  'Robustness & Adversarial Testing',
  'Computational Overhead & Latency',
]

export const GapsPage = () => {
  const [selectedPaperIds, setSelectedPaperIds] = useState([])
  const [focusAreas, setFocusAreas] = useState([])
  const [customFocusArea, setCustomFocusArea] = useState('')
  const [gapsData, setGapsData] = useState(null)
  const [isSourceDrawerOpen, setIsSourceDrawerOpen] = useState(false)

  const { data: papersData } = useQuery({
    queryKey: ['papers', 100, 0],
    queryFn: () => api.getPapers(100, 0),
  })
  const papers = papersData?.items || []

  const gapsMutation = useMutation({
    mutationFn: () => api.identifyGaps(selectedPaperIds, focusAreas),
    onSuccess: (data) => {
      setGapsData(data)
    },
  })

  const handleIdentify = (e) => {
    e.preventDefault()
    if (selectedPaperIds.length < 2 || gapsMutation.isPending) return
    gapsMutation.mutate()
  }

  const toggleFocusArea = (area) => {
    if (focusAreas.includes(area)) {
      setFocusAreas(focusAreas.filter((a) => a !== area))
    } else {
      setFocusAreas([...focusAreas, area])
    }
  }

  const handleAddCustomArea = (e) => {
    e.preventDefault()
    const trimmed = customFocusArea.trim()
    if (trimmed && !focusAreas.includes(trimmed)) {
      setFocusAreas([...focusAreas, trimmed])
      setCustomFocusArea('')
    }
  }

  const renderEvidenceStrengthBadge = (strength) => {
    switch (strength) {
      case 'strong':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            Strong Evidence
          </span>
        )
      case 'moderate':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
            Moderate Evidence
          </span>
        )
      case 'preliminary':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
            Preliminary Opportunity
          </span>
        )
      default:
        return null
    }
  }

  const renderNatureBadge = (nature) => {
    switch (nature) {
      case 'author_reported_limitation':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
            Author Stated Limitation
          </span>
        )
      case 'author_suggested_future_work':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-50 text-indigo-800 border border-indigo-200">
            Author Suggested Future Work
          </span>
        )
      case 'inferred_opportunity':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-purple-50 text-purple-800 border border-purple-200">
            Inferred Cross-Paper Opportunity
          </span>
        )
      default:
        return null
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-indigo-600" />
          Evidence-Grounded Research-Gap Identification
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Detect open opportunities, unresolved assumptions, and novel research avenues across 2 to 5
          papers, strictly bounded by the uploaded literature.
        </p>
      </div>

      <form onSubmit={handleIdentify} className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4">
        <PaperSelector
          papers={papers}
          selectedIds={selectedPaperIds}
          onChange={setSelectedPaperIds}
          mode="multiple"
          min={2}
          max={5}
          label="Select 2 to 5 Papers for Gap Discovery"
          helperText="Identifies unaddressed intersections and limitations within this specific paper collection."
        />

        <div className="pt-2 border-t border-slate-100 space-y-2">
          <label className="text-xs font-semibold text-slate-700 block">
            Focus Areas &amp; Angles (Optional)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {FOCUS_AREAS_SUGGESTIONS.map((area) => {
              const active = focusAreas.includes(area)
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => toggleFocusArea(area)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {area}
                </button>
              )
            })}
          </div>

          <div className="flex gap-2 max-w-sm pt-1">
            <input
              type="text"
              value={customFocusArea}
              onChange={(e) => setCustomFocusArea(e.target.value)}
              placeholder="Add custom focus topic..."
              className="flex-1 px-3 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={handleAddCustomArea}
              disabled={!customFocusArea.trim()}
              className="px-3 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg disabled:opacity-40"
            >
              Add
            </button>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={selectedPaperIds.length < 2 || gapsMutation.isPending}
            className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs flex items-center gap-2 transition-colors"
          >
            {gapsMutation.isPending ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Identifying Research Gaps...</span>
              </>
            ) : (
              <>
                <Lightbulb className="w-4 h-4" />
                <span>Discover Gaps across {selectedPaperIds.length} Papers</span>
              </>
            )}
          </button>
        </div>
      </form>

      <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start gap-2">
        <HelpCircle className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold text-slate-900">Academic Rigor Notice:</span> Research gaps
          identified here are grounded strictly in the <em>analyzed collection</em>. The system does
          not assert absolute worldwide novelty across all published scientific literature.
        </div>
      </div>

      {gapsMutation.isError && (
        <ErrorMessage
          error={
            gapsMutation.error instanceof ApiError
              ? gapsMutation.error.detail
              : gapsMutation.error.message
          }
          onRetry={() => gapsMutation.mutate()}
        />
      )}

      {gapsData && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900">
                {gapsData.gaps.length} Potential Research Gaps Identified
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Evaluated across {gapsData.paper_ids.length} papers
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsSourceDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors self-start sm:self-auto"
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              <span>Evidence Sources ({gapsData.sources.length})</span>
            </button>
          </div>

          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Synthesis of Research Opportunities
            </h4>
            <MarkdownView
              content={gapsData.overview}
              onCitationClick={() => setIsSourceDrawerOpen(true)}
            />
          </div>

          <div className="space-y-4">
            {gapsData.gaps.map((gap, index) => (
              <div
                key={gap.gap_id || index}
                className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs hover:border-indigo-300 transition-colors space-y-3"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                      {gap.gap_id || `GAP-${index + 1}`}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">{gap.title}</h4>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {renderNatureBadge(gap.gap_nature)}
                    {renderEvidenceStrengthBadge(gap.evidence_strength)}
                    <span className="px-2 py-0.5 rounded text-[11px] font-mono text-slate-500 bg-slate-100 border border-slate-200 capitalize">
                      {gap.category.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">{gap.description}</p>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-800 space-y-1">
                  <span className="font-semibold text-slate-900 block text-[11px] uppercase tracking-wider">
                    Grounding Evidence &amp; Reasoning:
                  </span>
                  <MarkdownView
                    content={gap.evidence_and_reasoning}
                    onCitationClick={() => setIsSourceDrawerOpen(true)}
                  />
                </div>

                <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-950 space-y-1">
                  <span className="font-semibold text-indigo-900 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                    <Compass className="w-3.5 h-3.5 text-indigo-600" />
                    Suggested Concrete Investigation:
                  </span>
                  <p className="leading-relaxed">{gap.suggested_research_direction}</p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-100 flex-wrap gap-2">
                  <span>
                    Supported by {gap.supporting_paper_ids.length} evaluated paper
                    {gap.supporting_paper_ids.length !== 1 ? 's' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSourceDrawerOpen(true)}
                    className="text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1"
                  >
                    <span>Inspect cited passages</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {gapsData.overall_limitations.length > 0 && (
            <div className="p-4 bg-slate-100 rounded-xl text-xs text-slate-600 space-y-1.5">
              <span className="font-semibold text-slate-800 block">
                Corpus Boundary Caveats:
              </span>
              <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-500">
                {gapsData.overall_limitations.map((lim, idx) => (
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
        sources={gapsData?.sources || []}
        title="Research Gap Evidence Chunks"
      />
    </div>
  )
}
