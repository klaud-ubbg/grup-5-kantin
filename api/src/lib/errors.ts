/** Error with an HTTP status code — serialised as JSON by the error middleware. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = 'error',
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Thrown by repositories when a generated order code is already taken. */
export class DuplicateOrderCodeError extends Error {
  constructor(code: string) {
    super(`Order code ${code} already exists`);
    this.name = 'DuplicateOrderCodeError';
  }
}
