import React from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Library,
  MessageSquare,
  Search,
  FileText,
  Scale,
  Microscope,
  Lightbulb,
  GraduationCap,
  Settings,
  User,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/library', label: 'Research Library', icon: Library },
  { to: '/chat', label: 'AI Research Chat', icon: MessageSquare, badge: 'RAG' },
  { to: '/search', label: 'Semantic Search', icon: Search },
  { to: '/summarize', label: 'Paper Summary', icon: FileText },
  { to: '/compare', label: 'Paper Comparison', icon: Scale },
  { to: '/analyze', label: 'Deep Analysis', icon: Microscope },
  { to: '/gaps', label: 'Research Gaps', icon: Lightbulb, badge: 'AI' },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export const Sidebar = ({ isOpen, isDesktopCollapsed = false, onClose, onToggleDesktop }) => {
  const { user } = useAuth()
  const handleLogoClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onClose?.()
    } else {
      onToggleDesktop?.()
    }
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-slate-900 text-slate-200 border-r border-slate-800 flex flex-col transition-transform duration-200 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isDesktopCollapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0'}`}
      >
        {/* Brand (click logo to move sidebar) */}
        <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleLogoClick}
              className="w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center text-white shadow-xs transition-colors cursor-pointer"
              aria-label="Hide sidebar"
              title="Toggle sidebar"
            >
              <GraduationCap className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-semibold text-sm text-white tracking-tight leading-none">
                Research Assistant
              </h1>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-3 pb-2 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
            Workspace
          </div>

          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-indigo-300 border border-slate-700">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Signed-in User Footer (links cleanly to Settings) */}
        {user && (
          <div className="p-3 border-t border-slate-800 bg-slate-950/40">
            <NavLink
              to="/settings"
              onClick={onClose}
              className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-slate-800/70 transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-indigo-300 shrink-0">
                <User className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">{user.name}</p>
                <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
              </div>
            </NavLink>
          </div>
        )}
      </aside>
    </>
  )
}
