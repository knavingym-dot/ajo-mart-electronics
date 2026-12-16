export class ApiError extends Error {
  status: number;
  field?: string | null;

  constructor(message: string, status: number, field?: string | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = field;
  }
}
