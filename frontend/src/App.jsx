import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { MainLayout } from './layouts/MainLayout'

// Lazy-loaded route components for performance and code-splitting
const AuthPage = React.lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
)
const DashboardPage = React.lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
)
const LibraryPage = React.lazy(() =>
  import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage }))
)
const ChatPage = React.lazy(() =>
  import('./pages/ChatPage').then((m) => ({ default: m.ChatPage }))
)
const SearchPage = React.lazy(() =>
  import('./pages/SearchPage').then((m) => ({ default: m.SearchPage }))
)
const SummarizePage = React.lazy(() =>
  import('./pages/SummarizePage').then((m) => ({ default: m.SummarizePage }))
)
const ComparePage = React.lazy(() =>
  import('./pages/ComparePage').then((m) => ({ default: m.ComparePage }))
)
const AnalyzePage = React.lazy(() =>
  import('./pages/AnalyzePage').then((m) => ({ default: m.AnalyzePage }))
)
const GapsPage = React.lazy(() =>
  import('./pages/GapsPage').then((m) => ({ default: m.GapsPage }))
)
const SettingsPage = React.lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

const RequireAuth = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
          Loading Workspace...
        </p>
      </div>
    )
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return children
}

export const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <React.Suspense
              fallback={
                <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                  <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                </div>
              }
            >
              <Routes>
                <Route path="/login" element={<AuthPage />} />
                <Route
                  path="/"
                  element={
                    <RequireAuth>
                      <MainLayout />
                    </RequireAuth>
                  }
                >
                  <Route index element={<DashboardPage />} />
                  <Route path="library" element={<LibraryPage />} />
                  <Route path="chat" element={<ChatPage />} />
                  <Route path="search" element={<SearchPage />} />
                  <Route path="summarize" element={<SummarizePage />} />
                  <Route path="compare" element={<ComparePage />} />
                  <Route path="analyze" element={<AnalyzePage />} />
                  <Route path="gaps" element={<GapsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </React.Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
