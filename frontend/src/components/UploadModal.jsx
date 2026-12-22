import React, { useState, useRef } from 'react'
import { UploadCloud, FileText, CheckCircle2, AlertCircle, X, ArrowRight } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api, ApiError } from '../services/api'

const MAX_FILE_SIZE = 15 * 1024 * 1024 // 15 MB

export const UploadModal = ({ isOpen, onClose }) => {
  const [file, setFile] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const [validationError, setValidationError] = useState(null)
  const [result, setResult] = useState(null)

  const fileInputRef = useRef(null)
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const uploadMutation = useMutation({
    mutationFn: (uploadFile) => api.uploadPaper(uploadFile),
    onSuccess: (data) => {
      setResult(data)
      queryClient.invalidateQueries({ queryKey: ['papers'] })
      queryClient.invalidateQueries({ queryKey: ['papers-stats'] })
    },
  })

  if (!isOpen) return null

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const validateAndSetFile = (selectedFile) => {
    setValidationError(null)
    setResult(null)

    if (!selectedFile.name.toLowerCase().endsWith('.pdf') && selectedFile.type !== 'application/pdf') {
      setValidationError('Only PDF documents (.pdf) are supported.')
      return
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setValidationError(`File size (${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB) exceeds the maximum allowed limit of 15 MB.`)
      return
    }

    if (selectedFile.size === 0) {
      setValidationError('The selected file is empty (0 bytes).')
      return
    }

    setFile(selectedFile)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0])
    }
  }

  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0])
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!file || uploadMutation.isPending) return
    uploadMutation.mutate(file)
  }

  const handleReset = () => {
    setFile(null)
    setResult(null)
    setValidationError(null)
    uploadMutation.reset()
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleNavigateToLibrary = () => {
    onClose()
    navigate('/library')
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">Upload Research Paper PDF</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Extracts text, preserves page numbers, and generates semantic embeddings
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            aria-label="Close upload modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {result ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-sm">Paper Ingested Successfully</h4>
                  <p className="text-xs text-emerald-800 mt-1">
                    Text extracted and indexed into PostgreSQL with vector embeddings.
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2 rounded bg-white/80 border border-emerald-200">
                      <span className="text-slate-500 block text-[10px] uppercase font-mono">Pages</span>
                      <span className="font-bold text-slate-800">{result.page_count}</span>
                    </div>
                    <div className="p-2 rounded bg-white/80 border border-emerald-200">
                      <span className="text-slate-500 block text-[10px] uppercase font-mono">Extracted</span>
                      <span className="font-bold text-slate-800">{result.extracted_page_count}</span>
                    </div>
                    <div className="p-2 rounded bg-white/80 border border-emerald-200">
                      <span className="text-slate-500 block text-[10px] uppercase font-mono">Chunks</span>
                      <span className="font-bold text-slate-800">{result.chunk_count}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Upload Another
                </button>
                <button
                  type="button"
                  onClick={handleNavigateToLibrary}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
                >
                  <span>View in Library</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : file
                      ? 'border-emerald-400 bg-emerald-50/20'
                      : 'border-slate-300 hover:border-slate-400 bg-slate-50/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileInputChange}
                  className="hidden"
                />

                <div className="w-12 h-12 mx-auto rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                  <UploadCloud className="w-6 h-6" />
                </div>

                <p className="text-xs font-medium text-slate-800">
                  Click to select or drag and drop a PDF file
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Supports standard academic PDFs up to 15 MB / 500 pages
                </p>
              </div>

              {file && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div className="truncate">
                      <p className="font-medium text-slate-800 truncate">{file.name}</p>
                      <p className="text-slate-500 text-[11px]">
                        {(file.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  {!uploadMutation.isPending && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleReset()
                      }}
                      className="text-slate-400 hover:text-slate-600 p-1"
                      aria-label="Remove selected file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              {validationError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">Invalid File</span>
                    <span>{validationError}</span>
                  </div>
                </div>
              )}

              {uploadMutation.isError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">Ingestion Failed</span>
                    <span>
                      {uploadMutation.error instanceof ApiError
                        ? uploadMutation.error.detail
                        : uploadMutation.error.message}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={uploadMutation.isPending}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!file || uploadMutation.isPending}
                  className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-xs"
                >
                  {uploadMutation.isPending ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Ingesting &amp; Embedding...</span>
                    </>
                  ) : (
                    <span>Start Ingestion</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
