import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { LibraryPage } from '../pages/LibraryPage'
import { UploadModal } from '../components/UploadModal'
import { api } from '../services/api'

vi.mock('../services/api', () => ({
  api: {
    getPapers: vi.fn(),
    getPaperChunks: vi.fn(),
    uploadPaper: vi.fn(),
    deletePaper: vi.fn(),
    retryEmbeddings: vi.fn(),
  },
  ApiError: class ApiError extends Error {
    constructor(message, status = 500, detail) {
      super(message)
      this.status = status
      this.detail = detail || message
    }
  },
}))

const mockPapers = [
  {
    id: 'paper-1',
    original_filename: 'transformer.pdf',
    stored_filename: 'paper-1.pdf',
    title: 'Attention Is All You Need',
    page_count: 15,
    extracted_page_count: 15,
    chunk_count: 42,
    embedded_chunk_count: 42,
    embedding_status: 'completed',
    file_size_bytes: 1024 * 1024 * 2,
    created_at: '2026-10-19T00:00:00Z',
    updated_at: '2026-10-19T00:00:00Z',
  },
  {
    id: 'paper-2',
    original_filename: 'resnet.pdf',
    stored_filename: 'paper-2.pdf',
    title: 'Deep Residual Learning',
    page_count: 12,
    extracted_page_count: 12,
    chunk_count: 36,
    embedded_chunk_count: 0,
    embedding_status: 'pending',
    file_size_bytes: 1024 * 1024 * 1.5,
    created_at: '2026-10-19T00:00:00Z',
    updated_at: '2026-10-19T00:00:00Z',
  },
]

describe('Library and Upload Features', () => {
  let queryClient

  beforeEach(() => {
    vi.clearAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
  })

  it('renders papers list and allows search filtering', async () => {
    vi.mocked(api.getPapers).mockResolvedValue({
      items: mockPapers,
      total: 2,
      limit: 100,
      offset: 0,
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <LibraryPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
      expect(screen.getByText('Deep Residual Learning')).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText(/search papers by title/i)
    await user.type(searchInput, 'residual')

    await waitFor(() => {
      expect(screen.getByText('Deep Residual Learning')).toBeInTheDocument()
      expect(screen.queryByText('Attention Is All You Need')).not.toBeInTheDocument()
    })
  })

  it('opens delete confirmation modal and executes deletion', async () => {
    vi.mocked(api.getPapers).mockResolvedValue({
      items: mockPapers,
      total: 2,
      limit: 100,
      offset: 0,
    })
    vi.mocked(api.deletePaper).mockResolvedValue({
      message: 'Paper deleted successfully',
      paper_id: 'paper-1',
    })

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <LibraryPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
    })

    const deleteButtons = screen.getAllByTitle('Delete paper and chunks')
    await user.click(deleteButtons[0])

    await waitFor(() => {
      expect(screen.getByText('Delete Research Paper')).toBeInTheDocument()
      expect(
        screen.getByText(/Are you sure you want to permanently delete/i)
      ).toBeInTheDocument()
    })

    const confirmButton = screen.getByRole('button', { name: 'Delete Paper' })
    await user.click(confirmButton)

    await waitFor(() => {
      expect(api.deletePaper).toHaveBeenCalledWith('paper-1')
    })
  })

  it('validates file extension in UploadModal', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <UploadModal isOpen={true} onClose={vi.fn()} />
        </BrowserRouter>
      </QueryClientProvider>
    )

    const invalidFile = new File(['hello'], 'document.docx', { type: 'application/vnd.openxmlformats' })
    const dropzone = screen.getByText(/Click to select or drag and drop a PDF file/i)

    const { fireEvent } = await import('@testing-library/react')
    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [invalidFile],
      },
    })

    await waitFor(() => {
      expect(screen.getByText(/Only PDF documents \(\.pdf\) are supported/i)).toBeInTheDocument()
    })
  })

  it('submits valid PDF and shows ingestion metrics on success', async () => {
    vi.mocked(api.uploadPaper).mockResolvedValue({
      paper_id: 'new-paper-id',
      original_filename: 'neural_odes.pdf',
      page_count: 18,
      extracted_page_count: 18,
      chunk_count: 55,
      storage_status: 'saved successfully',
      embedding_status: 'completed',
      chunks_preview: [],
    })

    const validPdf = new File(['%PDF-1.4 mock content'], 'neural_odes.pdf', {
      type: 'application/pdf',
    })

    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <UploadModal isOpen={true} onClose={vi.fn()} />
        </BrowserRouter>
      </QueryClientProvider>
    )

    const dropzone = screen.getByText(/Click to select or drag and drop a PDF file/i)
    const { fireEvent } = await import('@testing-library/react')
    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [validPdf],
      },
    })

    await waitFor(() => {
      expect(screen.getByText('neural_odes.pdf')).toBeInTheDocument()
    })

    const user = userEvent.setup()
    const submitButton = screen.getByRole('button', { name: 'Start Ingestion' })
    await user.click(submitButton)

    await waitFor(() => {
      expect(api.uploadPaper).toHaveBeenCalledWith(validPdf)
      expect(screen.getByText('Paper Ingested Successfully')).toBeInTheDocument()
      expect(screen.getByText('55')).toBeInTheDocument()
    })
  })
})
