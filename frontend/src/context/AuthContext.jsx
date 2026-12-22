import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  api,
  clearAuthToken,
  getAuthToken,
  onUnauthorized,
  setAuthToken,
} from '../services/api'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const queryClient = useQueryClient()
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(getAuthToken()))

  const logout = useCallback(() => {
    clearAuthToken()
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    onUnauthorized(() => {
      clearAuthToken()
      setUser(null)
      queryClient.clear()
    })
  }, [queryClient])

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      setIsLoading(false)
      return
    }
    let cancelled = false
    api
      .getMe()
      .then((res) => {
        if (!cancelled) {
          setUser(res.user || null)
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthToken()
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = async ({ email, password }) => {
    const data = await api.login({ email, password })
    setAuthToken(data.access_token)
    queryClient.clear()
    setUser(data.user)
    return data.user
  }

  const register = async ({ name, email, password }) => {
    const data = await api.register({ name, email, password })
    return data.user
  }

  const updateProfile = async ({ name, email }) => {
    const data = await api.updateProfile({ name, email })
    if (data.access_token) {
      setAuthToken(data.access_token)
    }
    setUser(data.user)
    return data.user
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
