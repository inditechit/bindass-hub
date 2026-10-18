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
