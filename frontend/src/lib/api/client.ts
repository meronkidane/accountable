// The API client: typed by the backend's schema, with its errors turned into ApiError.
import createClient from 'openapi-fetch';
import { serverStatus } from './serverStatus';
import type { components, paths } from './schema';

export type Schemas = components['schemas'];

export interface Blocker {
  kind: 'organization' | 'contact' | 'deal' | 'activity';
  id: number;
  name: string;
}

export class ApiError extends Error {
  status: number;
  errors: Record<string, string>;
  blockers: Blocker[];

  constructor(status: number, detail: string, errors: Record<string, string> = {}, blockers: Blocker[] = []) {
    super(detail);
    this.status = status;
    this.errors = errors;
    this.blockers = blockers;
  }
}

export class ServerDown extends Error {
  constructor() {
    super("Accountable's server isn't responding.");
  }
}

const SERVER_DOWN = [502, 503, 504];

async function guardedFetch(input: Request): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(input);
  } catch {
    serverStatus.set(false);
    throw new ServerDown();
  }
  const json = response.headers.get('content-type')?.includes('application/json');
  if (SERVER_DOWN.includes(response.status) || (response.status >= 500 && !json)) {
    serverStatus.set(false);
    throw new ServerDown();
  }
  serverStatus.set(true);
  return response;
}

export const client = createClient<paths>({ baseUrl: globalThis.location?.origin ?? '', fetch: guardedFetch });

type Result<T> = { data?: T; error?: unknown; response: Response };

/** Unwraps an openapi-fetch result: the data, or an ApiError. */
export async function unwrap<T>(promise: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await promise;
  if (response.ok) return data as T;
  const body = (error ?? {}) as { detail?: unknown; errors?: Record<string, string>; blockers?: Blocker[] };
  const detail = typeof body.detail === 'string' ? body.detail : 'Something went wrong. Try again.';
  throw new ApiError(response.status, detail, body.errors ?? {}, body.blockers ?? []);
}

/** The words to show for any error. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof ServerDown) return error.message;
  return 'Something went wrong. Try again.';
}
