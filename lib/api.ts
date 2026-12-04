/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import axios, { AxiosError } from "axios";
import { useAuthStore } from "@/store/authStore";
import { requestReauth } from "@/lib/reauth";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error(
    "NEXT_PUBLIC_API_URL is not defined. Please check your .env.local file."
  );
}

/* istanbul ignore next */
if (
  process.env.NODE_ENV === "production" &&
  API_URL.startsWith("http://") &&
  !API_URL.includes("localhost") &&
  !API_URL.includes("127.0.0.1")
) {
  throw new Error(
    "Production API must use HTTPS for external domains. Check NEXT_PUBLIC_API_URL in your .env file."
  );
}

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000,
  withCredentials: true,
});

// The agent endpoints (/agent/insights, /agent/ask) call an LLM through the
// backend's own ML proxy, which allows up to 130s for a slow-but-successful
// Ollama response (see bcm-v2-backend's RestTemplateConfig). The 10s default
// above is right for every other (fast, DB-backed) endpoint but would abort
// a legitimate agent response — pass this as a per-request `timeout` override
// on those two calls specifically, never change the instance default.
export const AGENT_REQUEST_TIMEOUT_MS = 140_000;

// The organization data export streams a ZIP of every record and uploaded
// file, which can take minutes on a large org or a slow connection. Matches
// the backend's spring.mvc.async.request-timeout (15m).
export const EXPORT_REQUEST_TIMEOUT_MS = 15 * 60_000;

api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().getToken();
    // A token the caller set on purpose wins: completing a login asks /auth/me
    // with the new session's token, while the store may still hold the
    // previous session's, just restored at page load (the demo's switch).
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: unknown) => { throw error; }
);

let refreshInFlight: Promise<string> | null = null;

const REFRESH_LOCK = "bcm-session-refresh";

function postRefresh(): Promise<string> {
  return axios.post<{ token: string }>(
    `${API_URL}/auth/refresh`,
    {},
    { withCredentials: true, timeout: 10000 }
  ).then((response) => response.data.token);
}

// Session restoration and 401 recovery share one request per browser tab,
// and the tabs take turns through a Web Lock: the refresh cookie is rotated
// on every use, so two tabs sending the same one at once would look like a
// stolen token to the backend and end the session. A tab that waited sends
// the cookie the other tab just received.
// Raw axios prevents recursive refresh when the refresh cookie has expired.
// Callers own state updates, including ignoring results after unmount.
export function refreshAccessToken(): Promise<string> {
  // A browser, or Node 21+ for the tests and the server: navigator is always there, locks maybe not.
  const locks = globalThis.navigator.locks;
  refreshInFlight ??= (locks ? locks.request(REFRESH_LOCK, postRefresh) : postRefresh()).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

function redirectToLogin() {
  /* istanbul ignore else */
  if (globalThis.window !== undefined) {
    globalThis.window.location.href = "/login";
  }
}

// Endpoints where a 401 is a domain-level outcome (wrong password, wrong TOTP
// code) the caller must see as-is — not a signal that the access token
// expired, which would otherwise trigger a doomed refresh attempt (no session
// exists yet) followed by a hard redirect that wipes in-progress login state.
// A rejected refresh itself must also propagate without another refresh attempt.
const AUTH_ENDPOINTS_WITHOUT_SESSION = ["/auth/login", "/auth/2fa/verify", "/auth/refresh"];

function isAuthEndpointWithoutSession(url: string | undefined): boolean {
  return AUTH_ENDPOINTS_WITHOUT_SESSION.some((path) => url?.endsWith(path));
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError & { userMessage?: string }) => {
    const originalRequest = error.config as typeof error.config & { _retry?: boolean; _reauth?: boolean };

    // The operation wants the password again (OWASP ASVS 7.5): ask, then repeat
    // it once with the confirmation. A cancelled dialog rejects as the 428 did.
    if (error.response?.status === 428 && originalRequest && !originalRequest._reauth) {
      originalRequest._reauth = true;
      const reauthToken = await requestReauth();
      originalRequest.headers = originalRequest.headers ?? {};
      originalRequest.headers["X-Reauth-Token"] = reauthToken;
      return api.request(originalRequest);
    }

    if (error.response?.status === 429) {
      error.userMessage = "Troppi tentativi, riprova tra 1 minuto";
      throw error;
    }

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpointWithoutSession(originalRequest.url)
    ) {
      return handle401(error, originalRequest);
    }

    /* istanbul ignore next */
    if (process.env.NODE_ENV === "development") {
      console.error("API Error:", error.response?.data || error.message);
    }

    throw error;
  }
);

async function handle401(
  error: AxiosError,
  originalRequest: NonNullable<typeof error.config> & { _retry?: boolean }
) {
  originalRequest._retry = true;

  try {
    // No body needed: the refresh_token cookie (HttpOnly, set by the backend
    // on login) is sent automatically because withCredentials is true.
    const token = await refreshAccessToken();
    useAuthStore.getState().setAccessToken(token);
    originalRequest.headers = originalRequest.headers ?? {};
    originalRequest.headers.Authorization = `Bearer ${token}`;
    return api.request(originalRequest);
  } catch (refreshError) {
    useAuthStore.getState().clearAuth();
    redirectToLogin();
    throw refreshError;
  }
}

export default api;
