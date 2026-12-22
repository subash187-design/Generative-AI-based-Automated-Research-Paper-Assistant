export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message)
    this.name = this.constructor.name
    this.statusCode = statusCode
  }
}

export function sendError(res, statusCode, detail) {
  return res.status(statusCode).json({ detail })
}
