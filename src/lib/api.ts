export const API_BASE =
  (import.meta as any).env?.VITE_API_BASE ||
  "https://astroapi.inditechit.com";

const ACCESS_KEY = "astro_admin_token";
const REFRESH_KEY = "astro_refresh_token";

export const apiUrl = (path: string) => {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${p.startsWith("/api") ? p : `/api${p}`}`;
};

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}

export function setAuthTokens(payload: {
  accessToken?: string;
  refreshToken?: string;
  token?: string;
  user?: unknown;
}) {
  const access = payload.accessToken || payload.token;
  if (access) localStorage.setItem(ACCESS_KEY, access);
  if (payload.refreshToken) localStorage.setItem(REFRESH_KEY, payload.refreshToken);
  if (payload.user) localStorage.setItem("astro_user", JSON.stringify(payload.user));
}

export function clearAuth() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem("astro_user");
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;
    try {
      const res = await fetch(apiUrl("/auth/refresh"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      const json = await res.json();
      if (!res.ok || json.status !== 200) {
        clearAuth();
        return null;
      }
      setAuthTokens(json);
      return json.accessToken || json.token || null;
    } catch {
      clearAuth();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

/** Authenticated fetch with auto refresh. Prefer apiGet/apiSend for JSON APIs. */
export async function apiFetch(
  path: string,
  init: RequestInit = {},
  retry = true
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (
    !headers.has("Content-Type") &&
    init.body &&
    !(typeof FormData !== "undefined" && init.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }
  const access = getAccessToken();
  if (access) headers.set("Authorization", `Bearer ${access}`);

  // Absolute upload URLs (e.g. /upload/...) bypass /api prefix helper
  const url = path.startsWith("http")
    ? path
    : path.startsWith("/upload")
      ? `${API_BASE}${path}`
      : apiUrl(path);

  const res = await fetch(url, { ...init, headers });
  if (res.status !== 401 || !retry) return res;

  const next = await refreshAccessToken();
  if (!next) {
    if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
      window.location.href = "/login";
    }
    return res;
  }
  return apiFetch(path, init, false);
}

export async function apiGet<T = any>(path: string): Promise<T> {
  const res = await apiFetch(path, { method: "GET" });
  return res.json();
}

export async function apiSend<T = any>(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown
): Promise<T> {
  const res = await apiFetch(path, {
    method,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

/**
 * Revenue split for a billed minute.
 * Host % from host commission fields; agent % from agency (zodiac_sign);
 * admin gets the remainder. Host share is protected if host+agent > 100.
 */
export function splitFromCommission(
  commissionPct: string | number | null | undefined,
  agentCommissionPct?: string | number | null
) {
  let performer = parseFloat(String(commissionPct ?? ""));
  if (!Number.isFinite(performer) || performer < 0) performer = 40;
  if (performer > 100) performer = 100;

  let agent = parseFloat(String(agentCommissionPct ?? ""));
  if (!Number.isFinite(agent) || agent < 0) agent = 0;
  if (agent > 100) agent = 100;
  if (performer + agent > 100) agent = Math.max(0, 100 - performer);

  return {
    performerPct: performer,
    agentPct: agent,
    adminPct: Math.max(0, 100 - performer - agent),
  };
}
