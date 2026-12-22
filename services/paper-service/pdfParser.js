import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import { AppError, settings } from '@research-assistant/shared'

export class PDFProcessingError extends AppError {}

export class PDFValidationError extends PDFProcessingError {
  constructor(message = 'Invalid PDF file.') {
    super(message, 400)
  }
}

export class PDFSizeLimitExceededError extends PDFProcessingError {
  constructor(message = 'File size exceeds the allowed limit.') {
    super(message, 413)
  }
}

export class PDFPageLimitExceededError extends PDFProcessingError {
  constructor(message = 'Document exceeds the maximum page limit.') {
    super(message, 400)
  }
}

export class PDFEncryptedError extends PDFProcessingError {
  constructor(
    message = 'Password-protected PDF files are not supported. Please remove encryption and try again.'
  ) {
    super(message, 400)
  }
}

export class PDFNoTextError extends PDFProcessingError {
  constructor(
    message = 'The uploaded PDF contains no extractable text. Scanned documents requiring OCR are not supported.'
  ) {
    super(message, 400)
  }
}

export function validatePdfBuffer(buffer, filename = '') {
  if (!filename.toLowerCase().endsWith('.pdf')) {
    throw new PDFValidationError(
      `Unsupported file type. Only PDF documents are accepted. Received: ${filename}`
    )
  }
  if (!buffer || buffer.length === 0) {
    throw new PDFValidationError('The uploaded file is empty.')
  }
  if (buffer.length > settings.MAX_FILE_SIZE_BYTES) {
    throw new PDFSizeLimitExceededError(
      `File size exceeds the maximum limit of ${Math.floor(settings.MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB.`
    )
  }
  const header = buffer.subarray(0, 5).toString('ascii')
  if (header !== '%PDF-') {
    throw new PDFValidationError(
      "Invalid file format: Missing standard '%PDF-' signature."
    )
  }
}

export async function extractPagesFromPdf(
  pdfBuffer,
  maxPages = settings.MAX_PAGE_COUNT
) {
  const header = pdfBuffer.subarray(0, 5).toString('ascii')
  if (header !== '%PDF-') {
    throw new PDFValidationError(
      "Invalid file format: Missing standard '%PDF-' signature."
    )
  }

  let doc
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(pdfBuffer),
      verbosity: 0,
      useSystemFonts: true,
    })
    doc = await loadingTask.promise
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase()
    if (err?.name === 'PasswordException' || msg.includes('password') || msg.includes('encrypted')) {
      throw new PDFEncryptedError()
    }
    throw new PDFValidationError('Invalid or corrupted PDF file structure.')
  }

  try {
    const totalPages = doc.numPages
    if (totalPages === 0) {
      throw new PDFValidationError('The PDF document contains zero pages.')
    }
    if (totalPages > maxPages) {
      throw new PDFPageLimitExceededError(
        `Document contains ${totalPages} pages, which exceeds the limit of ${maxPages} pages.`
      )
    }

    const extractedPages = []
    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      try {
        const page = await doc.getPage(pageNum)
        const textContent = await page.getTextContent()
        const rawText = (textContent.items || [])
          .map((item) => item.str || '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
        if (rawText) {
          extractedPages.push({ pageNumber: pageNum, text: rawText })
        }
      } catch {
        // Continue extracting remaining pages if a single page fails
      }
    }

    if (extractedPages.length === 0) {
      throw new PDFNoTextError()
    }

    return {
      pageCount: totalPages,
      extractedPageCount: extractedPages.length,
      pages: extractedPages,
    }
  } finally {
    await doc.destroy().catch(() => {})
  }
}
