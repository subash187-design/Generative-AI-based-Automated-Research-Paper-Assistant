import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { SearchPage } from '../pages/SearchPage'
import { api } from '../services/api'

vi.mock('../services/api', () => ({
  api: {
    getPapers: vi.fn(),
    search: vi.fn(),
  },
  ApiError: class ApiError extends Error {
    constructor(message, status = 500, detail) {
      super(message)
      this.status = status
      this.detail = detail || message
    }
  },
}))

describe('Semantic Search Interface', () => {
  let queryClient

  beforeEach(() => {
    vi.clearAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    vi.mocked(api.getPapers).mockResolvedValue({
      items: [],
      total: 0,
      limit: 100,
      offset: 0,
    })
  })

  it('executes search and displays ranked results with similarity scores', async () => {
    vi.mocked(api.search).mockResolvedValue({
      query: 'residual mapping',
      total_results: 1,
      results: [
        {
          chunk_id: 'c1',
          paper_id: 'p2',
          paper_title: 'Deep Residual Learning',
          original_filename: 'resnet.pdf',
          page_number: 2,
          chunk_index: 1,
          text: 'We let the stacked layers fit a residual mapping F(x) = H(x) - x.',
          similarity_score: 0.9124,
        },
      ],
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    const searchInput = screen.getByPlaceholderText(/Enter concepts, research questions/i)
    await user.type(searchInput, 'residual mapping')

    const searchButton = screen.getByRole('button', { name: 'Search' })
    await user.click(searchButton)

    await waitFor(() => {
      expect(screen.getByText('Deep Residual Learning')).toBeInTheDocument()
      expect(screen.getByText('0.9124')).toBeInTheDocument()
      expect(screen.getByText('Page 2')).toBeInTheDocument()
      expect(
        screen.getByText('We let the stacked layers fit a residual mapping F(x) = H(x) - x.')
      ).toBeInTheDocument()
    })
  })

  it('renders empty state when no chunks match similarity threshold', async () => {
    vi.mocked(api.search).mockResolvedValue({
      query: 'quantum superposition',
      total_results: 0,
      results: [],
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    const searchInput = screen.getByPlaceholderText(/Enter concepts, research questions/i)
    await user.type(searchInput, 'quantum superposition')

    const searchButton = screen.getByRole('button', { name: 'Search' })
    await user.click(searchButton)

    await waitFor(() => {
      expect(screen.getByText('No Semantically Matching Chunks')).toBeInTheDocument()
    })
  })
})
