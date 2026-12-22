import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../App'
import { api } from '../services/api'

vi.mock('../services/api', () => {
  let token = 'mock-jwt-token'
  return {
    getAuthToken: () => token,
    setAuthToken: (t) => {
      token = t
    },
    clearAuthToken: () => {
      token = null
    },
    onUnauthorized: vi.fn(),
    api: {
      register: vi.fn(),
      login: vi.fn(),
      getMe: vi.fn(),
      updateProfile: vi.fn(),
      changePassword: vi.fn(),
      getHealth: vi.fn(),
      getPapers: vi.fn(),
      getPaper: vi.fn(),
      getPaperChunks: vi.fn(),
      uploadPaper: vi.fn(),
      deletePaper: vi.fn(),
      retryEmbeddings: vi.fn(),
      search: vi.fn(),
      askQuestion: vi.fn(),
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
  }
})

import { clearAuthToken, setAuthToken } from '../services/api'

describe('App Layout and Navigation', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
    vi.clearAllMocks()
    setAuthToken('mock-jwt-token')
    vi.mocked(api.getMe).mockResolvedValue({
      user: {
        id: 'u1',
        name: 'Ada Researcher',
        email: 'ada@university.edu',
      },
    })
    vi.mocked(api.getHealth).mockResolvedValue({ status: 'ok' })
    vi.mocked(api.getPapers).mockResolvedValue({
      items: [
        {
          id: 'c1f7a0b5-7c22-4416-8659-1bcda66c6c51',
          original_filename: 'attention.pdf',
          stored_filename: 'c1f7a0b5-7c22-4416-8659-1bcda66c6c51.pdf',
          title: 'Attention Is All You Need',
          page_count: 15,
          extracted_page_count: 15,
          chunk_count: 42,
          embedded_chunk_count: 42,
          embedding_status: 'completed',
          file_size_bytes: 1200000,
          created_at: '2026-10-19T00:00:00Z',
          updated_at: '2026-10-19T00:00:00Z',
        },
      ],
      total: 1,
      limit: 10,
      offset: 0,
    })
  })

  it('renders the application layout and brand header', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByText('AI Research Paper Assistant')).toBeInTheDocument()
      expect(screen.getByText('Research Assistant')).toBeInTheDocument()
      expect(screen.getByText('Academic Research Intelligence')).toBeInTheDocument()
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
    })
  })

  it('navigates to Research Library when clicking sidebar link', async () => {
    const user = userEvent.setup()
    render(<App />)

    const libraryLinks = await screen.findAllByRole('link', { name: /Research Library/i })
    await user.click(libraryLinks[0])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Research Library', level: 1 })).toBeInTheDocument()
    })
  })

  it('navigates to AI Research Chat when clicking sidebar link', async () => {
    const user = userEvent.setup()
    render(<App />)

    const chatLinks = await screen.findAllByRole('link', { name: /AI Research Chat/i })
    await user.click(chatLinks[0])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /AI Research Chat/i, level: 1 })).toBeInTheDocument()
    }, { timeout: 4000 })
  })

  it('navigates to Semantic Search when clicking sidebar link', async () => {
    const user = userEvent.setup()
    render(<App />)

    const searchLinks = await screen.findAllByRole('link', { name: /Semantic Search/i })
    await user.click(searchLinks[0])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Semantic Vector Search/i, level: 1 })).toBeInTheDocument()
    })
  })

  it('navigates to Paper Summarization when clicking sidebar link', async () => {
    const user = userEvent.setup()
    render(<App />)

    const summaryLinks = await screen.findAllByRole('link', { name: /Paper Summary/i })
    await user.click(summaryLinks[0])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Academic Paper Summarization/i, level: 1 })).toBeInTheDocument()
    })
  })

  it('navigates to Multi-Paper Comparison when clicking sidebar link', async () => {
    const user = userEvent.setup()
    render(<App />)

    const compareLinks = await screen.findAllByRole('link', { name: /Paper Comparison/i })
    await user.click(compareLinks[0])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Multi-Paper Comparative Analysis/i, level: 1 })).toBeInTheDocument()
    })
  })

  it('navigates to Deep Analysis when clicking sidebar link', async () => {
    const user = userEvent.setup()
    render(<App />)

    const analyzeLinks = await screen.findAllByRole('link', { name: /Deep Analysis/i })
    await user.click(analyzeLinks[0])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Methodology & Results Deep Analysis/i, level: 1 })).toBeInTheDocument()
    })
  })

  it('navigates to Research Gaps when clicking sidebar link', async () => {
    const user = userEvent.setup()
    render(<App />)

    const gapsLinks = await screen.findAllByRole('link', { name: /Research Gaps/i })
    await user.click(gapsLinks[0])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Evidence-Grounded Research-Gap Identification/i, level: 1 })).toBeInTheDocument()
    })
  })

  it('toggles desktop sidebar via logo button and supports full-screen page expansion', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)

    const hideSidebarBtn = await screen.findByRole('button', { name: /Hide sidebar/i })
    await user.click(hideSidebarBtn)

    const showSidebarBtn = await screen.findByRole('button', { name: /Show sidebar/i })
    expect(showSidebarBtn).toBeInTheDocument()
    expect(container.querySelector('aside')).toHaveClass('lg:-translate-x-full')

    await user.click(showSidebarBtn)
    expect(container.querySelector('aside')).toHaveClass('lg:translate-x-0')

    const expandBtn = screen.getByRole('button', { name: /Expand to full screen view/i })
    await user.click(expandBtn)

    expect(screen.getByRole('button', { name: /Exit full screen view/i })).toBeInTheDocument()
    expect(container.querySelector('main')).toHaveClass('max-w-none')
  })

  it('redirects unauthenticated users to /login and signs in successfully', async () => {
    clearAuthToken()
    vi.mocked(api.login).mockResolvedValue({
      access_token: 'fresh-token',
      token_type: 'bearer',
      user: {
        id: 'u1',
        name: 'Ada Researcher',
        email: 'ada@university.edu',
      },
    })

    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => {
      expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText(/Email Address/i), 'ada@university.edu')
    await user.type(screen.getByLabelText(/^Password$/i), 'password123')
    const signInBtns = screen.getAllByRole('button', { name: /^Sign In$/i })
    await user.click(signInBtns[1])

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
    })
  })

  it('redirects to Sign In view after creating an account and then signs in to Home', async () => {
    clearAuthToken()
    vi.mocked(api.register).mockResolvedValue({
      access_token: 'reg-token',
      token_type: 'bearer',
      user: {
        id: 'u2',
        name: 'Grace Hopper',
        email: 'grace@navy.mil',
      },
    })
    vi.mocked(api.login).mockResolvedValue({
      access_token: 'login-token',
      token_type: 'bearer',
      user: {
        id: 'u2',
        name: 'Grace Hopper',
        email: 'grace@navy.mil',
      },
    })

    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => {
      expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument()
    })

    // Switch to Create Account tab
    await user.click(screen.getByRole('button', { name: /^Create Account$/i }))
    await user.type(screen.getByLabelText(/Full Name/i), 'Grace Hopper')
    await user.type(screen.getByLabelText(/Email Address/i), 'grace@navy.mil')
    await user.type(screen.getByLabelText(/^Password$/i), 'compiler123')

    const createButtons = screen.getAllByRole('button', { name: /^Create Account$/i })
    await user.click(createButtons[1])

    // Should stay on /login, switch back to Sign In mode, and show success message
    await waitFor(() => {
      expect(
        screen.getByText(/Account created successfully\. Please sign in with your credentials\./i)
      ).toBeInTheDocument()
    })
    expect(screen.queryByLabelText(/Full Name/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Attention Is All You Need')).not.toBeInTheDocument()
    expect(screen.getByLabelText(/Email Address/i)).toHaveValue('grace@navy.mil')
    expect(screen.getByLabelText(/^Password$/i)).toHaveValue('')

    // Sign in manually to reach Home
    await user.type(screen.getByLabelText(/^Password$/i), 'compiler123')
    const signInBtns = screen.getAllByRole('button', { name: /^Sign In$/i })
    await user.click(signInBtns[1])

    await waitFor(() => {
      expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument()
    })
  })

  it('navigates to Settings, updates profile, toggles Black/White theme, and logs out', async () => {
    vi.mocked(api.updateProfile).mockResolvedValue({
      access_token: 'updated-token',
      user: {
        id: 'u1',
        name: 'Dr. Ada Lovelace',
        email: 'ada@university.edu',
      },
    })

    const user = userEvent.setup()
    render(<App />)

    const settingsLinks = await screen.findAllByRole('link', { name: /^Settings$/i })
    await user.click(settingsLinks[0])

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Settings & Account/i, level: 1 })).toBeInTheDocument()
    })

    // Inline header/sidebar logout buttons removed
    expect(screen.queryByRole('button', { name: /Sign out from header/i })).not.toBeInTheDocument()

    // Toggle Black Theme
    await user.click(screen.getByRole('button', { name: /Black Theme/i }))
    expect(document.documentElement).toHaveClass('dark')
    await user.click(screen.getByRole('button', { name: /White Theme/i }))
    expect(document.documentElement).not.toHaveClass('dark')

    // Update profile name
    const nameInput = screen.getByLabelText(/Full Name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Dr. Ada Lovelace')
    await user.click(screen.getByRole('button', { name: /Save Profile/i }))

    await waitFor(() => {
      expect(screen.getByText(/Profile details updated successfully/i)).toBeInTheDocument()
    })

    // Log out from Settings
    await user.click(screen.getByRole('button', { name: /Log Out/i }))

    await waitFor(() => {
      expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument()
    })
  })
})
