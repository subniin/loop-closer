export class ConflictError extends Error { readonly type = 'conflict'; }
export class ForbiddenError extends Error { readonly type = 'forbidden'; }
export class ValidationError extends Error {
  readonly type = 'validation';
  constructor(readonly errors: string[]) { super(errors.join('; ')); }
}
