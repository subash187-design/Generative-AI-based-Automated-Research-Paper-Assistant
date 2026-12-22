import React, { useState, Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { UploadModal } from '../components/UploadModal'

const RouteLoadingFallback = () => (
  <div className="flex flex-col items-center justify-center min-h-[320px] space-y-3 py-12">
    <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    <p className="text-xs font-medium text-slate-500 tracking-wide uppercase">Loading Page...</p>
  </div>
)

export const MainLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [desktopCollapsed, setDesktopCollapsed] = useState(false)
  const [isFullWidth, setIsFullWidth] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)

  const handleToggleFullScreen = async () => {
    const next = !isFullWidth
    setIsFullWidth(next)
    setDesktopCollapsed(next)

    try {
      if (next && !document.fullscreenElement && document.documentElement?.requestFullscreen) {
        await document.documentElement.requestFullscreen()
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen()
      }
    } catch {
      // Browser or headless environment declined native fullscreen; layout full-width still applies
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        isDesktopCollapsed={desktopCollapsed}
        onClose={() => setSidebarOpen(false)}
        onToggleDesktop={() => setDesktopCollapsed((prev) => !prev)}
      />

      {/* Main Body */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          desktopCollapsed ? 'lg:pl-0' : 'lg:pl-64'
        }`}
      >
        {/* Header */}
        <Header
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          isDesktopCollapsed={desktopCollapsed}
          onToggleDesktopSidebar={() => setDesktopCollapsed((prev) => !prev)}
          isFullWidth={isFullWidth}
          onToggleFullWidth={handleToggleFullScreen}
          onOpenUpload={() => setUploadOpen(true)}
        />

        {/* Dynamic Page Content */}
        <main
          className={`flex-1 w-full mx-auto transition-all duration-200 ${
            isFullWidth ? 'max-w-none p-4 lg:p-6' : 'max-w-7xl p-4 lg:p-8'
          }`}
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            <Outlet context={{ onOpenUpload: () => setUploadOpen(true) }} />
          </Suspense>
        </main>
      </div>

      {/* Global Upload Modal */}
      <UploadModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} />
    </div>
  )
}
