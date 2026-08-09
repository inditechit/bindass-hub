export const API_BASE =
  (import.meta as any).env?.VITE_API_BASE ||
  "https://astroapi.inditechit.com";

export const apiUrl = (path: string) => {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${p.startsWith("/api") ? p : `/api${p}`}`;
};

export async function apiGet<T = any>(path: string): Promise<T> {
  const res = await fetch(apiUrl(path));
  return res.json();
}

export async function apiSend<T = any>(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown
): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

/** Performer % from admin fields; admin gets the remainder. Default 40/60. */
export function splitFromCommission(commissionPct: string | number | null | undefined) {
  let performer = parseFloat(String(commissionPct ?? ""));
  if (!Number.isFinite(performer) || performer < 0) performer = 40;
  if (performer > 100) performer = 100;
  return {
    performerPct: performer,
    adminPct: 100 - performer,
  };
}
