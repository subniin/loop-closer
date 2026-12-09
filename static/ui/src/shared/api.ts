import { invoke } from '@forge/bridge';

export type ApiError = Error & { type?: string; errors?: string[] };
type Body<T> = { data?: T; error?: { type: string; message: string; errors?: string[] } };

/** Call a backend resolver; resolver errors become thrown ApiError. */
export async function call<T>(key: string, payload: Record<string, unknown> = {}): Promise<T> {
  const raw = (await invoke(key, payload as never)) as unknown as Body<T> | { body: Body<T> };
  const res: Body<T> = raw && 'body' in raw ? raw.body : (raw as Body<T>);
  if (res?.error) throw Object.assign(new Error(res.error.message), res.error) as ApiError;
  return res?.data as T;
}
