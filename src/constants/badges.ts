/** Host badge ranks stored in `astrologers.boost` (existing DB field). */
export const HOST_BADGES = [
  { value: "1", label: "Diamond", rank: 1 },
  { value: "2", label: "Gold", rank: 2 },
  { value: "4", label: "Silver", rank: 3 },
  { value: "3", label: "Bronze", rank: 4 },
  { value: "0", label: "New", rank: 5 },
] as const;

export type HostBadgeValue = (typeof HOST_BADGES)[number]["value"];

export function badgeLabel(boost: string | number | null | undefined): string {
  const key = String(boost ?? "0");
  return HOST_BADGES.find((b) => b.value === key)?.label || "New";
}

export function badgeRank(boost: string | number | null | undefined): number {
  const key = String(boost ?? "0");
  return HOST_BADGES.find((b) => b.value === key)?.rank ?? 5;
}
