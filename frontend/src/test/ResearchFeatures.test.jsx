import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { SummarizePage } from '../pages/SummarizePage'
import { ComparePage } from '../pages/ComparePage'
import { AnalyzePage } from '../pages/AnalyzePage'
import { GapsPage } from '../pages/GapsPage'
import { api } from '../services/api'

vi.mock('../services/api', () => ({
  api: {
    getPapers: vi.fn(),
    summarize: vi.fn(),
    compare: vi.fn(),
    analyze: vi.fn(),
    identifyGaps: vi.fn(),
  },
  ApiError: class ApiError extends Error {
    constructor(message, status = 500, detail) {
      super(message)
      this.status = status
      this.detail = detail || message
    }
  },
}))

const mockPapersList = [
  {
    id: 'p1',
    original_filename: 'attention.pdf',
    stored_filename: 'p1.pdf',
    title: 'Attention Is All You Need',
    page_count: 10,
    extracted_page_count: 10,
    chunk_count: 15,
    embedded_chunk_count: 15,
    embedding_status: 'completed',
    file_size_bytes: 40000,
    created_at: '2026-10-19T00:00:00Z',
    updated_at: '2026-10-19T00:00:00Z',
  },
  {
    id: 'p2',
    original_filename: 'resnet.pdf',
    stored_filename: 'p2.pdf',
    title: 'Deep Residual Learning',
    page_count: 12,
    extracted_page_count: 12,
    chunk_count: 18,
    embedded_chunk_count: 18,
    embedding_status: 'completed',
    file_size_bytes: 45000,
    created_at: '2026-10-19T00:00:00Z',
    updated_at: '2026-10-19T00:00:00Z',
  },
]

describe('Advanced Research Intelligence Interfaces', () => {
  let queryClient

  beforeEach(() => {
    vi.clearAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    vi.mocked(api.getPapers).mockResolvedValue({
      items: mockPapersList,
      total: 2,
      limit: 100,
      offset: 0,
    })
  })

  it('renders structured paper summary with sections and citations', async () => {
    vi.mocked(api.summarize).mockResolvedValue({
      paper_id: 'p1',
      paper_title: 'Attention Is All You Need',
      original_filename: 'attention.pdf',
      summary: 'Introduces the Transformer model based on multi-head self-attention [S1].',
      sections: {
        problem_motivation: 'Recurrent models are slow to parallelize [S1].',
        objectives: 'Eliminate recurrence and convolution entirely [S1].',
        methodology: 'Multi-head attention and positional encodings [S1].',
        findings_results: 'Achieves 28.4 BLEU on English-to-German [S2].',
        limitations: 'Quadratic scaling with sequence length [S3].',
      },
      sources: [
        {
          source_id: 'S1',
          paper_id: 'p1',
          paper_title: 'Attention Is All You Need',
          original_filename: 'attention.pdf',
          page_number: 1,
          chunk_id: 'c1',
          chunk_index: 0,
          text: 'The Transformer relies entirely on self-attention mechanisms.',
          similarity_score: 1.0,
          is_cited: true,
        },
      ],
      processing_metadata: {
        strategy: 'single-stage',
      },
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <SummarizePage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
    })

    const paperRow = screen.getByText('Attention Is All You Need')
    await user.click(paperRow)

    const generateButton = screen.getByRole('button', { name: /Generate Structured Summary/i })
    await user.click(generateButton)

    await waitFor(() => {
      expect(screen.getByText('Executive Synthesis')).toBeInTheDocument()
      expect(screen.getByText(/Recurrent models are slow to parallelize/i)).toBeInTheDocument()
      expect(screen.getByText(/Achieves 28.4 BLEU on English-to-German/i)).toBeInTheDocument()
      expect(screen.getByText(/Quadratic scaling with sequence length/i)).toBeInTheDocument()
    })
  })

  it('compares two papers and renders similarities, differences, and conflicts', async () => {
    vi.mocked(api.compare).mockResolvedValue({
      paper_ids: ['p1', 'p2'],
      papers: [
        {
          paper_id: 'p1',
          title: 'Attention Is All You Need',
          original_filename: 'attention.pdf',
          page_count: 10,
          chunk_count: 15,
        },
        {
          paper_id: 'p2',
          title: 'Deep Residual Learning',
          original_filename: 'resnet.pdf',
          page_count: 12,
          chunk_count: 18,
        },
      ],
      comparison_overview: 'Both architectures improve deep network training [S1, S2].',
      criteria_comparisons: [
        {
          criterion: 'Problem Formulation',
          paper_findings: {
            p1: 'Overcomes sequential bottleneck of RNNs [S1].',
            p2: 'Overcomes degradation problem of deep CNNs [S2].',
          },
          synthesis: 'Both address fundamental training bottlenecks in deep models.',
        },
      ],
      similarities: ['Both use residual connections around sub-layers [S1, S2].'],
      differences: ['Paper 1 uses attention [S1]; Paper 2 uses convolution [S2].'],
      conflicting_findings: [],
      limitations_of_comparison: ['Comparison limited to 2 uploaded papers.'],
      sources: [],
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ComparePage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
      expect(screen.getByText('Deep Residual Learning')).toBeInTheDocument()
    })

    await user.click(screen.getByText('Attention Is All You Need'))
    await user.click(screen.getByText('Deep Residual Learning'))

    const compareButton = screen.getByRole('button', { name: /Compare 2 Papers/i })
    await user.click(compareButton)

    await waitFor(() => {
      expect(screen.getByText(/Both architectures improve deep network training/i)).toBeInTheDocument()
      expect(screen.getByText(/Key Commonalities & Similarities/i)).toBeInTheDocument()
      expect(screen.getByText(/Primary Architectural & Empirical Differences/i)).toBeInTheDocument()
    })
  })

  it('hides empty differences and criteria matrix cards when empty', async () => {
    vi.mocked(api.compare).mockResolvedValue({
      paper_ids: ['p1', 'p2'],
      papers: [
        {
          paper_id: 'p1',
          title: 'Attention Is All You Need',
          original_filename: 'attention.pdf',
          page_count: 10,
          chunk_count: 15,
        },
        {
          paper_id: 'p2',
          title: 'Deep Residual Learning',
          original_filename: 'resnet.pdf',
          page_count: 12,
          chunk_count: 18,
        },
      ],
      comparison_overview: 'Papers contain identical content [S1].',
      criteria_comparisons: [],
      similarities: ['Shared methodology [S1].'],
      differences: [],
      conflicting_findings: [],
      limitations_of_comparison: [],
      sources: [],
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ComparePage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
    })
    await user.click(screen.getByText('Attention Is All You Need'))
    await user.click(screen.getByText('Deep Residual Learning'))
    await user.click(screen.getByRole('button', { name: /Compare 2 Papers/i }))

    await waitFor(() => {
      expect(screen.getByText(/Key Commonalities & Similarities/i)).toBeInTheDocument()
      expect(
        screen.queryByText(/Primary Architectural & Empirical Differences/i)
      ).not.toBeInTheDocument()
      expect(
        screen.queryByText(/Detailed Dimension-by-Dimension Matrix/i)
      ).not.toBeInTheDocument()
    })
  })

  it('performs deep analysis and strictly separates author vs inferred limitations', async () => {
    vi.mocked(api.analyze).mockResolvedValue({
      paper_id: 'p1',
      paper_title: 'Attention Is All You Need',
      original_filename: 'attention.pdf',
      analysis_type: 'limitations',
      summary: 'Analysis of stated and inferred constraints [S1].',
      findings: {
        evaluation_scope: 'Evaluated only on machine translation tasks.',
      },
      author_reported_limitations: [
        'Memory complexity scales quadratically with length [S1].',
      ],
      inferred_limitations: [
        {
          description: 'Potential degradation on extremely long document context.',
          reasoning: 'Fixed sinusoidal embeddings may not extrapolate indefinitely.',
          supporting_sources: ['S1'],
        },
      ],
      uncertainty_or_missing_info: [],
      sources: [],
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AnalyzePage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
    })

    await user.click(screen.getByText('Attention Is All You Need'))
    await user.click(screen.getByText('Limitations & Validity'))

    const analyzeButton = screen.getByRole('button', { name: /Analyze LIMITATIONS/i })
    await user.click(analyzeButton)

    await waitFor(() => {
      expect(screen.getByText('Author-Reported Limitations')).toBeInTheDocument()
      expect(screen.getByText(/Memory complexity scales quadratically with length/i)).toBeInTheDocument()
      expect(screen.getByText('Inferred Methodological Constraints')).toBeInTheDocument()
      expect(
        screen.getByText(/Potential degradation on extremely long document context/i)
      ).toBeInTheDocument()
      expect(
        screen.getByText(/Fixed sinusoidal embeddings may not extrapolate indefinitely/i)
      ).toBeInTheDocument()
    })
  })

  it('identifies research gaps with taxonomy and evidence strength badges', async () => {
    vi.mocked(api.identifyGaps).mockResolvedValue({
      paper_ids: ['p1', 'p2'],
      overview: 'Synthesizes open opportunities across the 2 papers [S1, S2].',
      gaps: [
        {
          gap_id: 'GAP-1',
          title: 'Hybrid Vision-Transformer Attention Scaling',
          category: 'methodological',
          description: 'Combining residual bottlenecks with self-attention for high resolution.',
          gap_nature: 'inferred_opportunity',
          evidence_and_reasoning: 'Neither paper explores attention in convolutional stages [S1, S2].',
          supporting_paper_ids: ['p1', 'p2'],
          suggested_research_direction: 'Test attention layers within residual stages on ImageNet.',
          evidence_strength: 'strong',
        },
      ],
      overall_limitations: ['Gaps are relative to the 2 analyzed papers.'],
      sources: [],
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <GapsPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
      expect(screen.getByText('Deep Residual Learning')).toBeInTheDocument()
    })

    await user.click(screen.getByText('Attention Is All You Need'))
    await user.click(screen.getByText('Deep Residual Learning'))

    const discoverButton = screen.getByRole('button', { name: /Discover Gaps across 2 Papers/i })
    await user.click(discoverButton)

    await waitFor(() => {
      expect(screen.getByText('GAP-1')).toBeInTheDocument()
      expect(screen.getByText('Hybrid Vision-Transformer Attention Scaling')).toBeInTheDocument()
      expect(screen.getByText('Strong Evidence')).toBeInTheDocument()
      expect(screen.getByText('Inferred Cross-Paper Opportunity')).toBeInTheDocument()
      expect(screen.getByText('Academic Rigor Notice:')).toBeInTheDocument()
    })
  })
})
