import React from 'react'
import { GraduationCap, Upload, Maximize2, Minimize2 } from 'lucide-react'

export const Header = ({
  onToggleSidebar,
  isDesktopCollapsed = false,
  onToggleDesktopSidebar,
  isFullWidth = false,
  onToggleFullWidth,
  onOpenUpload,
}) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center text-white shadow-xs transition-colors cursor-pointer lg:hidden"
          aria-label="Toggle navigation menu"
          title="Toggle sidebar"
        >
          <GraduationCap className="w-5 h-5" />
        </button>
        {onToggleDesktopSidebar && isDesktopCollapsed && (
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            className="hidden lg:flex w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-500 items-center justify-center text-white shadow-xs transition-colors cursor-pointer"
            aria-label="Show sidebar"
            title="Show sidebar"
          >
            <GraduationCap className="w-5 h-5" />
          </button>
        )}
        <div>
          <h2 className="text-sm font-semibold text-slate-900 tracking-tight">
            AI Research Paper Assistant
          </h2>
          <p className="text-[11px] text-slate-500 hidden sm:block">
            Evidence-grounded scholarly analysis with page citations
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {onToggleFullWidth && (
          <button
            type="button"
            onClick={onToggleFullWidth}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              isFullWidth
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
            aria-label={isFullWidth ? 'Exit full screen view' : 'Expand to full screen view'}
            title={isFullWidth ? 'Exit full screen' : 'Full screen view'}
          >
            {isFullWidth ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {isFullWidth ? 'Exit Full Screen' : 'Full Screen'}
            </span>
          </button>
        )}
        {onOpenUpload && (
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Paper</span>
          </button>
        )}
      </div>
    </header>
  )
}
