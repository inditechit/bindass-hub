/** Host badge ranks stored in `astrologers.boost` (existing DB field). */
export const HOST_BADGES = [
  { value: "5", label: "Pro", rank: 1 },
  { value: "1", label: "Diamond", rank: 2 },
  { value: "2", label: "Gold", rank: 3 },
  { value: "4", label: "Silver", rank: 4 },
  { value: "3", label: "Bronze", rank: 5 },
  { value: "0", label: "New", rank: 6 },
] as const;

export type HostBadgeValue = (typeof HOST_BADGES)[number]["value"];

export function badgeLabel(boost: string | number | null | undefined): string {
  const key = String(boost ?? "0");
  return HOST_BADGES.find((b) => b.value === key)?.label || "New";
}

export function badgeRank(boost: string | number | null | undefined): number {
  const key = String(boost ?? "0");
  return HOST_BADGES.find((b) => b.value === key)?.rank ?? 6;
}
