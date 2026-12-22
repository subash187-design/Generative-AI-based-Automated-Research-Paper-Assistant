import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { ChatPage } from '../pages/ChatPage'
import { api, ApiError } from '../services/api'

vi.mock('../services/api', () => ({
  api: {
    getPapers: vi.fn(),
    askQuestion: vi.fn(),
  },
  ApiError: class ApiError extends Error {
    constructor(message, status = 500, detail) {
      super(message)
      this.status = status
      this.detail = detail || message
    }
  },
}))

describe('AI Research Chat Interface', () => {
  let queryClient

  beforeEach(() => {
    vi.clearAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    vi.mocked(api.getPapers).mockResolvedValue({
      items: [
        {
          id: 'p1',
          original_filename: 'attention.pdf',
          stored_filename: 'p1.pdf',
          title: 'Attention Is All You Need',
          page_count: 10,
          extracted_page_count: 10,
          chunk_count: 20,
          embedded_chunk_count: 20,
          embedding_status: 'completed',
          file_size_bytes: 50000,
          created_at: '2026-10-19T00:00:00Z',
          updated_at: '2026-10-19T00:00:00Z',
        },
      ],
      total: 1,
      limit: 100,
      offset: 0,
    })
  })

  it('renders suggested example questions and fills input on click', async () => {
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ChatPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    const exampleButton = screen.getByText(
      'What is the primary architectural contribution or methodology proposed in this work?'
    )
    expect(exampleButton).toBeInTheDocument()

    await user.click(exampleButton)
    const textarea = screen.getByPlaceholderText(/Ask a question about the papers/i)
    expect(textarea).toHaveValue(
      'What is the primary architectural contribution or methodology proposed in this work?'
    )
  })

  it('submits question and renders answer with interactive citations', async () => {
    vi.mocked(api.askQuestion).mockResolvedValue({
      question: 'What is multi-head attention?',
      answer:
        'Multi-head attention allows the model to jointly attend to information from different representation subspaces [S1].',
      sources: [
        {
          source_id: 'S1',
          paper_id: 'p1',
          paper_title: 'Attention Is All You Need',
          original_filename: 'attention.pdf',
          page_number: 4,
          chunk_id: 'c1',
          chunk_index: 3,
          text: 'Multi-head attention allows the model to attend to different representation subspaces.',
          similarity_score: 0.895,
          is_cited: true,
        },
      ],
      insufficient_evidence: false,
      total_sources_retrieved: 1,
      total_sources_cited: 1,
      paper_ids: ['p1'],
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ChatPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    const textarea = screen.getByPlaceholderText(/Ask a question about the papers/i)
    await user.type(textarea, 'What is multi-head attention?')

    const sendButton = screen.getByRole('button', { name: 'Send question' })
    await user.click(sendButton)

    await waitFor(() => {
      expect(
        screen.getByText(/Multi-head attention allows the model to jointly attend/i)
      ).toBeInTheDocument()
      expect(screen.getByText('[S1]')).toBeInTheDocument()
      expect(screen.getByText(/1 Sources Retrieved/i)).toBeInTheDocument()
    })

    const citationPill = screen.getByText('[S1]')
    await user.click(citationPill)

    await waitFor(() => {
      expect(screen.getByText('Page 4')).toBeInTheDocument()
      expect(
        screen.getByText(
          'Multi-head attention allows the model to attend to different representation subspaces.'
        )
      ).toBeInTheDocument()
    })
  })

  it('renders insufficient evidence banner when backend flags it', async () => {
    vi.mocked(api.askQuestion).mockResolvedValue({
      question: 'What is the recipe for chocolate cake?',
      answer: 'I cannot answer this question based on the provided papers.',
      sources: [],
      insufficient_evidence: true,
      total_sources_retrieved: 0,
      total_sources_cited: 0,
      paper_ids: null,
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ChatPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    const textarea = screen.getByPlaceholderText(/Ask a question about the papers/i)
    await user.type(textarea, 'What is the recipe for chocolate cake?')

    const sendButton = screen.getByRole('button', { name: 'Send question' })
    await user.click(sendButton)

    await waitFor(() => {
      expect(
        screen.getByText(
          /The uploaded documents do not contain sufficient evidence to fully address this query/i
        )
      ).toBeInTheDocument()
    })
  })

  it('renders helpful message when LLM API key is not configured', async () => {
    vi.mocked(api.askQuestion).mockRejectedValue(
      new ApiError(
        'LLM API key is not configured. Please set LLM_API_KEY or OPENAI_API_KEY in .env.',
        503,
        'LLM API key is not configured. Please set LLM_API_KEY or OPENAI_API_KEY in .env.'
      )
    )

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ChatPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    const textarea = screen.getByPlaceholderText(/Ask a question about the papers/i)
    await user.type(textarea, 'Summarize this paper')

    const sendButton = screen.getByRole('button', { name: 'Send question' })
    await user.click(sendButton)

    await waitFor(() => {
      expect(screen.getByText('LLM Credentials Not Configured')).toBeInTheDocument()
      expect(screen.getByText(/Tip: Set/i)).toBeInTheDocument()
    })
  })
})
