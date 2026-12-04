// Putting the server's own words into a form (3.6): each field's error under it, focus to the first.
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { ApiError, errorMessage } from '../lib/api/client';

export function applyServerErrors<T extends FieldValues>(
  form: UseFormReturn<T>,
  error: unknown,
  fields: readonly string[],
): string | null {
  if (error instanceof ApiError && Object.keys(error.errors).length) {
    let first: string | null = null;
    let unplaced: string | null = null;
    for (const [field, message] of Object.entries(error.errors)) {
      if (fields.includes(field)) {
        form.setError(field as Path<T>, { type: 'server', message });
        first ??= field;
      } else {
        unplaced ??= message;
      }
    }
    if (first) form.setFocus(first as Path<T>);
    return unplaced;
  }
  return errorMessage(error);
}
