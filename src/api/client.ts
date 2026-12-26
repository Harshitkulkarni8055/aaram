// The address of the server, for example http://192.168.1.20:3000/api/v1. Without it the app runs on sample data.
const BASE_URL = process.env.EXPO_PUBLIC_API_URL;
export const SERVER = !!BASE_URL;

const TIMEOUT_MS = 15_000;
export const AI_TIMEOUT_MS = 45_000;

// status is 0 when no answer arrived.
export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

// Kept in memory only, so closing the app signs out.
let token: string | null = null;
let onSignedOut = () => {};
export const setToken = (next: string | null) => { token = next; };
export const setSignedOutHandler = (handler: () => void) => { onSignedOut = handler; };

export async function api<T>(method: 'GET' | 'POST', path: string, body?: object | Uint8Array<ArrayBuffer>, timeoutMs = TIMEOUT_MS): Promise<T> {
  const sent = token;
  const type = body instanceof Uint8Array ? 'audio/wav' : 'application/json';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { ...(sent ? { Authorization: `Bearer ${sent}` } : {}), ...(body ? { 'Content-Type': type } : {}) },
      body: body instanceof Uint8Array ? body : body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    text = await response.text();
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check the Wi-Fi and try again.');
  } finally {
    clearTimeout(timer);
  }
  let data: { error?: string } | undefined;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw new ApiError(response.status, 'The server gave an unexpected answer.');
  }
  if (!response.ok) {
    // A failed sign-in is also a 401, but then there is no session to end.
    if (response.status === 401 && sent && sent === token) onSignedOut();
    throw new ApiError(response.status, data?.error ?? 'Something went wrong. Try again.');
  }
  return data as T;
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Try again.';
