import React, { createContext, useContext, useEffect, useState } from 'react'

const THEME_STORAGE_KEY = 'research_assistant_theme'
const PREFS_STORAGE_KEY = 'research_assistant_prefs'

export const DEFAULT_PREFERENCES = {
  defaultTopK: 5,
  defaultSummaryDetail: 'standard',
}

export function getStoredPreferences() {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY)
    if (!raw) return DEFAULT_PREFERENCES
    const parsed = JSON.parse(raw)
    const topK = Number(parsed.defaultTopK)
    const detail = ['brief', 'standard', 'detailed'].includes(parsed.defaultSummaryDetail)
      ? parsed.defaultSummaryDetail
      : 'standard'
    return {
      defaultTopK: Number.isInteger(topK) && topK >= 1 && topK <= 20 ? topK : 5,
      defaultSummaryDetail: detail,
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

const ThemeContext = createContext(null)

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
      return saved === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })

  const [preferences, setPreferences] = useState(() => getStoredPreferences())

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
      root.setAttribute('data-theme', 'dark')
    } else {
      root.classList.remove('dark')
      root.setAttribute('data-theme', 'light')
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  const updatePreferences = (patch) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch }
      try {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  const resetPreferences = () => {
    setPreferences(DEFAULT_PREFERENCES)
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(DEFAULT_PREFERENCES))
    } catch {
      // ignore
    }
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
        preferences,
        updatePreferences,
        resetPreferences,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider')
  }
  return ctx
}
