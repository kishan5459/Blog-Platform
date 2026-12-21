export type ErrorCode =
  | 'BadRequest'
  | 'ValidationError'
  | 'AuthenticationError'
  | 'AuthorizationError'
  | 'NotFound'
  | 'ServerError';

/** An error whose message is safe to show to the client. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const badRequest = (message: string) =>
  new ApiError(400, 'BadRequest', message);
export const unauthorized = (message: string) =>
  new ApiError(401, 'AuthenticationError', message);
export const forbidden = (message: string) =>
  new ApiError(403, 'AuthorizationError', message);
export const notFound = (message: string) =>
  new ApiError(404, 'NotFound', message);
