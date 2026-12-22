import React from 'react'

export const StatusBadge = ({ status, className = '' }) => {
  switch (String(status).toLowerCase()) {
    case 'completed':
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-200 ${className}`}
        >
          <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-emerald-500" />
          Completed
        </span>
      )
    case 'pending':
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 ${className}`}
        >
          <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-amber-500 animate-pulse" />
          Pending
        </span>
      )
    case 'partial':
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200 ${className}`}
        >
          <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-blue-500" />
          Partial
        </span>
      )
    case 'failed':
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800 border border-rose-200 ${className}`}
        >
          <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-rose-500" />
          Failed
        </span>
      )
    default:
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 ${className}`}
        >
          {status}
        </span>
      )
  }
}
