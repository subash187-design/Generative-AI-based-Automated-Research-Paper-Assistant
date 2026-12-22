import React, { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  User,
  Lock,
  Sun,
  Moon,
  Sliders,
  Activity,
  LogOut,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Trash2,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  Database,
  Check,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { api, ApiError } from '../services/api'
import { ErrorMessage } from '../components/ErrorMessage'

const SECTIONS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Sun },
  { id: 'research', label: 'Research Defaults', icon: Sliders },
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'system', label: 'System Status', icon: Activity },
  { id: 'session', label: 'Session', icon: LogOut },
]

function getInitials(name, email) {
  const source = (name || email || 'U').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

function evaluatePasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', barClass: 'bg-slate-200' }
  let score = 0
  if (pw.length >= 6) score += 1
  if (pw.length >= 10) score += 1
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1

  if (score <= 1) return { score: 1, label: 'Weak', barClass: 'bg-rose-500' }
  if (score === 2) return { score: 2, label: 'Fair', barClass: 'bg-amber-500' }
  if (score === 3) return { score: 3, label: 'Good', barClass: 'bg-indigo-500' }
  return { score: 4, label: 'Strong', barClass: 'bg-emerald-500' }
}

export const SettingsPage = () => {
  const { user, updateProfile, logout } = useAuth()
  const { theme, setTheme, preferences, updatePreferences, resetPreferences } = useTheme()
  const queryClient = useQueryClient()

  const [activeNav, setActiveNav] = useState('profile')

  // Profile form state
  const [name, setName] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState(null)
  const [profileSuccess, setProfileSuccess] = useState(null)

  useEffect(() => {
    setName(user?.name || '')
    setEmail(user?.email || '')
  }, [user])

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState(null)
  const [passwordSuccess, setPasswordSuccess] = useState(null)

  const [cacheCleared, setCacheCleared] = useState(false)

  const {
    data: healthData,
    isLoading: healthLoading,
    isFetching: healthFetching,
    refetch: refetchHealth,
  } = useQuery({
    queryKey: ['system-health'],
    queryFn: () => api.getHealth(),
  })

  const jumpToSection = (id) => {
    setActiveNav(id)
    const el = document.getElementById(`settings-section-${id}`)
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setProfileError(null)
    setProfileSuccess(null)

    if (name.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.')
      return
    }
    if (!email.trim().includes('@')) {
      setProfileError('Please enter a valid email address.')
      return
    }

    setProfileSaving(true)
    try {
      await updateProfile({ name: name.trim(), email: email.trim() })
      setProfileSuccess('Profile details updated successfully.')
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.detail : err?.message || 'Update failed.')
    } finally {
      setProfileSaving(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPasswordError(null)
    setPasswordSuccess(null)

    if (!currentPassword) {
      setPasswordError('Please enter your current password.')
      return
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }

    setPasswordSaving(true)
    try {
      await api.changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordSuccess('Password updated successfully.')
    } catch (err) {
      setPasswordError(
        err instanceof ApiError ? err.detail : err?.message || 'Failed to change password.'
      )
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleClearCache = () => {
    queryClient.clear()
    setCacheCleared(true)
    setTimeout(() => setCacheCleared(false), 2500)
  }

  const strength = evaluatePasswordStrength(newPassword)
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Active Account'
  const activeDb =
    healthData?.services?.find((s) => s.db)?.db?.toUpperCase() || 'CONNECTED'

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header + Account Summary Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white font-bold text-base flex items-center justify-center shadow-xs shrink-0">
            {getInitials(user?.name, user?.email)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Settings &amp; Account
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3 h-3" />
                Authenticated
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {user?.name} &middot; {user?.email} &middot; {memberSince}
            </p>
          </div>
        </div>
      </div>

      {/* Two-Column Settings Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-start">
        {/* Sticky Left Navigation Rail */}
        <nav
          aria-label="Settings sections"
          className="bg-white border border-slate-200 rounded-2xl p-2 shadow-xs lg:sticky lg:top-24 flex lg:flex-col gap-1 overflow-x-auto"
        >
          {SECTIONS.map((sec) => {
            const Icon = sec.icon
            const isActive = activeNav === sec.id
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpToSection(sec.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{sec.label}</span>
              </button>
            )
          })}
        </nav>

        {/* Main Settings Stack */}
        <div className="space-y-6">
          {/* 1. Profile Section */}
          <section
            id="settings-section-profile"
            className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">User Profile</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Personalize how your researcher identity appears across your workspace.
                </p>
              </div>
              <User className="w-4 h-4 text-slate-400" />
            </div>

            <form onSubmit={handleSaveProfile} className="p-6 space-y-5">
              {profileError && <ErrorMessage error={profileError} />}
              {profileSuccess && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{profileSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:gap-4 items-center">
                <label
                  htmlFor="settings-name"
                  className="text-xs font-semibold text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:gap-4 items-center">
                <label
                  htmlFor="settings-email"
                  className="text-xs font-semibold text-slate-700"
                >
                  Email Address
                </label>
                <input
                  id="settings-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
                >
                  {profileSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Changes...</span>
                    </>
                  ) : (
                    <span>Save Profile</span>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* 2. Appearance — Black & White Theme */}
          <section
            id="settings-section-appearance"
            className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Appearance Theme</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose between crisp White (Light) and high-contrast Black (Dark) mode.
                </p>
              </div>
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-slate-400" />
              ) : (
                <Sun className="w-4 h-4 text-slate-400" />
              )}
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* White Theme Card */}
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer relative ${
                  theme === 'light'
                    ? 'border-indigo-600 ring-2 ring-indigo-500/20 bg-indigo-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                {/* Mini Workspace Preview */}
                <div className="w-full h-20 rounded-lg bg-slate-50 border border-slate-200 mb-3 p-2 flex gap-2 overflow-hidden">
                  <div className="w-8 h-full rounded bg-slate-900 flex flex-col gap-1 p-1">
                    <div className="w-3 h-3 rounded bg-indigo-500" />
                    <div className="w-full h-1 rounded bg-slate-700 mt-1" />
                    <div className="w-4/5 h-1 rounded bg-slate-700" />
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div className="h-3 rounded bg-white border border-slate-200" />
                    <div className="flex-1 rounded bg-white border border-slate-200 p-1.5 space-y-1">
                      <div className="w-2/3 h-1.5 rounded bg-slate-800" />
                      <div className="w-full h-1 rounded bg-slate-300" />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-900">White Theme</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Clean bright paper reading surface
                    </p>
                  </div>
                  {theme === 'light' && (
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </button>

              {/* Black Theme Card */}
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer relative ${
                  theme === 'dark'
                    ? 'border-indigo-600 ring-2 ring-indigo-500/20 bg-indigo-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                {/* Mini Dark Workspace Preview */}
                <div className="w-full h-20 rounded-lg bg-zinc-950 border border-zinc-800 mb-3 p-2 flex gap-2 overflow-hidden">
                  <div className="w-8 h-full rounded bg-black border border-zinc-800 flex flex-col gap-1 p-1">
                    <div className="w-3 h-3 rounded bg-white" />
                    <div className="w-full h-1 rounded bg-zinc-800 mt-1" />
                    <div className="w-4/5 h-1 rounded bg-zinc-800" />
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div className="h-3 rounded bg-zinc-900 border border-zinc-800" />
                    <div className="flex-1 rounded bg-zinc-900 border border-zinc-800 p-1.5 space-y-1">
                      <div className="w-2/3 h-1.5 rounded bg-zinc-100" />
                      <div className="w-full h-1 rounded bg-zinc-700" />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-900">Black Theme</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      High-contrast monochrome dark mode
                    </p>
                  </div>
                  {theme === 'dark' && (
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </button>
            </div>
          </section>

          {/* 3. Research & Retrieval Defaults */}
          <section
            id="settings-section-research"
            className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Research Defaults</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure default retrieval depth and summarization granularity.
                </p>
              </div>
              <button
                type="button"
                onClick={resetPreferences}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="p-6 divide-y divide-slate-100 space-y-5">
              {/* top_k Setting */}
              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3 sm:gap-4 items-start">
                <div>
                  <label htmlFor="pref-top-k" className="text-xs font-semibold text-slate-700 block">
                    Retrieval Chunks (top_k)
                  </label>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Default passages fetched per query in Chat and Search.
                  </p>
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-center gap-3">
                    <input
                      id="pref-top-k"
                      type="range"
                      min="1"
                      max="20"
                      value={preferences.defaultTopK}
                      onChange={(e) =>
                        updatePreferences({ defaultTopK: Number.parseInt(e.target.value, 10) })
                      }
                      className="flex-1 accent-indigo-600 cursor-pointer"
                    />
                    <span className="w-9 text-center py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {preferences.defaultTopK}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {[3, 5, 8, 12].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => updatePreferences({ defaultTopK: preset })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          preferences.defaultTopK === preset
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {preset} chunks
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Summary Detail Setting */}
              <div className="pt-5 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3 sm:gap-4 items-start">
                <div>
                  <span className="text-xs font-semibold text-slate-700 block">
                    Summary Detail Level
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Default depth applied when summarizing uploaded papers.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'brief', label: 'Brief', desc: 'High-level bullets' },
                    { id: 'standard', label: 'Standard', desc: 'Balanced coverage' },
                    { id: 'detailed', label: 'Detailed', desc: 'Deep evidence' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updatePreferences({ defaultSummaryDetail: opt.id })}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        preferences.defaultSummaryDetail === opt.id
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p
                        className={`text-[10px] mt-0.5 ${
                          preferences.defaultSummaryDetail === opt.id
                            ? 'opacity-80'
                            : 'text-slate-500'
                        }`}
                      >
                        {opt.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cache Reset Row */}
              <div className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-700">Browser Query Cache</p>
                  <p className="text-[11px] text-slate-500">
                    Force fresh reads from the backend for library and chunk queries.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearCache}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{cacheCleared ? 'Cache Cleared' : 'Clear Cache'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* 4. Security / Password */}
          <section
            id="settings-section-security"
            className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Password &amp; Security</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Passwords are salted and hashed with Node.js <code>scrypt</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPasswords ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="p-6 space-y-4">
              {passwordError && <ErrorMessage error={passwordError} />}
              {passwordSuccess && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:gap-4 items-center">
                <label htmlFor="current-password" className="text-xs font-semibold text-slate-700">
                  Current Password
                </label>
                <input
                  id="current-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:gap-4 items-start">
                <label htmlFor="new-password" className="text-xs font-semibold text-slate-700 sm:pt-2">
                  New Password
                </label>
                <div className="space-y-2">
                  <input
                    id="new-password"
                    type={showPasswords ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  {newPassword && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((step) => (
                          <span
                            key={step}
                            className={`h-1 rounded-full ${
                              strength.score >= step ? strength.barClass : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {strength.label}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:gap-4 items-center">
                <label htmlFor="confirm-password" className="text-xs font-semibold text-slate-700">
                  Confirm New Password
                </label>
                <input
                  id="confirm-password"
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  disabled={passwordSaving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
                >
                  {passwordSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* 5. System & Microservices Health */}
          <section
            id="settings-section-system"
            className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">System &amp; Microservices</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live health diagnostics across API Gateway and domain services.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  <Database className="w-3 h-3" />
                  <span>{activeDb}</span>
                </span>
                <button
                  type="button"
                  onClick={() => refetchHealth()}
                  disabled={healthFetching}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${healthFetching ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            <div className="p-6">
              {healthLoading ? (
                <p className="text-xs text-slate-500">Checking backend microservices...</p>
              ) : healthData?.services ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {healthData.services.map((svc) => (
                    <div
                      key={svc.name}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{svc.name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Database: {svc.db || 'n/a'}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          svc.healthy
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            svc.healthy ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        {svc.healthy ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  API Gateway status: {healthData?.status || 'Unavailable'}
                </p>
              )}
            </div>
          </section>

          {/* 6. Account Session / Log Out */}
          <section
            id="settings-section-session"
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900">Account Session</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sign out from this browser and clear cached research data for{' '}
                <strong className="text-slate-800">{user?.email}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
