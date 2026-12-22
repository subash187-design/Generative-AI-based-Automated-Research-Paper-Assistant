import React from 'react'
import { AlertCircle, RefreshCw, KeyRound, WifiOff } from 'lucide-react'

export const ErrorMessage = ({ error, onRetry, className = '' }) => {
  if (!error) return null

  const message = typeof error === 'string' ? error : error.message
  const isKeyError =
    message.toLowerCase().includes('llm api key') ||
    message.toLowerCase().includes('api key is not configured')
  const isNetworkError =
    message.toLowerCase().includes('unable to connect') ||
    message.toLowerCase().includes('failed to fetch') ||
    message.toLowerCase().includes('network')

  return (
    <div
      className={`rounded-lg border p-4 bg-rose-50 border-rose-200 text-rose-900 ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="shrink-0 text-rose-600 mt-0.5">
          {isKeyError ? (
            <KeyRound className="w-5 h-5 text-amber-600" />
          ) : isNetworkError ? (
            <WifiOff className="w-5 h-5 text-rose-600" />
          ) : (
            <AlertCircle className="w-5 h-5" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-sm">
            {isKeyError
              ? 'LLM Credentials Not Configured'
              : isNetworkError
                ? 'Backend Connection Failed'
                : 'Request Error'}
          </h4>
          <p className="mt-1 text-xs text-rose-700 leading-relaxed break-words">{message}</p>
          {isKeyError && (
            <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2 rounded">
              Tip: Set <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">LLM_API_KEY</code> in{' '}
              <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">.env</code> or set{' '}
              <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">LLM_PROVIDER="mock"</code> for offline testing.
            </p>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-800 bg-rose-100 hover:bg-rose-200 rounded-md transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Operation
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
