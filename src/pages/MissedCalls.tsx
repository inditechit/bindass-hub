import { useEffect, useMemo, useState } from "react";
import { PhoneMissed, Search, Loader2, Trash2 } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Input } from "@/components/ui/input";
import { apiGet, apiSend } from "@/lib/api";

interface MissedCall {
  id: number;
  user_id: number;
  astro_id: number;
  bell_rang?: number | string;
  by?: string;
  created_at?: string;
  user_name?: string;
  user_email?: string;
  user_img_url?: string;
  astrologer_name?: string;
  host_displayname?: string;
}

const MissedCalls = () => {
  const [rows, setRows] = useState<MissedCall[]>([]);
  const [hostIds, setHostIds] = useState<number[] | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const { userType, userId } = useMemo(() => {
    try {
      const storedUser = localStorage.getItem("astro_user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        return { userType: parsed?.type || "admin", userId: parsed?.id || null };
      }
    } catch {
      /* ignore */
    }
    return { userType: "admin", userId: null };
  }, []);

  const fetchMissed = async () => {
    setLoading(true);
    try {
      let allowedHostIds: number[] | null = null;

      if (userType === "agent" && userId) {
        const hostsJson = await apiGet<{ status: number; data?: any[] }>("/get_astrologer");
        if (hostsJson.status === 200 && Array.isArray(hostsJson.data)) {
          allowedHostIds = hostsJson.data
            .filter((h) => String(h.skill) === String(userId))
            .map((h) => Number(h.id));
        } else {
          allowedHostIds = [];
        }
        setHostIds(allowedHostIds);
      } else {
        setHostIds(null);
      }

      const json = await apiGet<{ status: number; data?: MissedCall[]; message?: string }>(
        "/get_reject_chat"
      );
      const list = json.status === 200 && Array.isArray(json.data) ? json.data : [];

      const filtered =
        allowedHostIds === null
          ? list
          : list.filter((r) => allowedHostIds!.includes(Number(r.astro_id)));

      setRows(filtered);
    } catch (err) {
      console.error("Failed to fetch missed calls", err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMissed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userType, userId]);

  const canDelete = userType === "admin";

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    if (!window.confirm("Delete this missed call record?")) return;
    setDeletingId(id);
    try {
      const json = await apiSend<{ status: number; message?: string }>(
        `/delete_reject_chat/${id}`,
        "DELETE"
      );
      if (json.status === 200) {
        setRows((prev) => prev.filter((r) => r.id !== id));
      } else {
        alert(json.message || "Failed to delete");
      }
    } catch (err) {
      console.error("Delete missed call failed", err);
      alert("Failed to delete missed call");
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.user_id).includes(q) ||
      String(r.astro_id).includes(q) ||
      (r.user_name || "").toLowerCase().includes(q) ||
      (r.astrologer_name || "").toLowerCase().includes(q) ||
      (r.host_displayname || "").toLowerCase().includes(q) ||
      (r.by || "").toLowerCase().includes(q)
    );
  });

  const formatWhen = (r: MissedCall) => {
    if (r.created_at) return new Date(r.created_at).toLocaleString();
    const ts = Number(r.bell_rang);
    if (Number.isFinite(ts) && ts > 0) {
      const ms = ts < 1e12 ? ts * 1000 : ts;
      return new Date(ms).toLocaleString();
    }
    return "—";
  };

  const typeLabel = (by?: string) => {
    const v = (by || "").toLowerCase();
    if (v === "miss_call") return "Missed Voice";
    if (v === "miss_vcall") return "Missed Video";
    if (v === "miss_chat") return "Missed Chat";
    if (v === "reject_call" || v === "call") return "Rejected Voice";
    if (v === "reject_vcall" || v === "vcall" || v === "video") return "Rejected Video";
    if (v === "reject_chat" || v === "chat") return "Rejected Chat";
    if (v.startsWith("miss")) return "Missed";
    if (v.startsWith("reject")) return "Rejected";
    return by || "Missed";
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-display font-bold">Miss Call History</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Rejected or unanswered requests
              {userType === "agent" && hostIds
                ? ` · ${hostIds.length} host${hostIds.length === 1 ? "" : "s"}`
                : ""}
            </p>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search user, host, type…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-72 pl-10 bg-muted/50 border-border"
            />
          </div>
        </div>

        <div className="glass-card p-5">
          {loading ? (
            <div className="flex justify-center p-10">
              <Loader2 className="animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <PhoneMissed className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">No missed calls found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-left">
                    <th className="py-3 px-2 font-medium">ID</th>
                    <th className="py-3 px-2 font-medium">User</th>
                    <th className="py-3 px-2 font-medium">Host</th>
                    <th className="py-3 px-2 font-medium">Type</th>
                    <th className="py-3 px-2 font-medium">When</th>
                    {canDelete && (
                      <th className="py-3 px-2 text-center font-medium">Delete</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                    >
                      <td className="py-3 px-2 font-mono text-xs font-bold">#{r.id}</td>
                      <td className="py-3 px-2">
                        <p className="font-medium">{r.user_name || `User ${r.user_id}`}</p>
                        <p className="text-[10px] text-muted-foreground font-mono">
                          ID {r.user_id}
                        </p>
                      </td>
                      <td className="py-3 px-2">
                        <p className="font-medium">
                          {r.host_displayname || r.astrologer_name || `Host ${r.astro_id}`}
                        </p>
                        <p className="text-[10px] text-muted-foreground font-mono">
                          ID {r.astro_id}
                        </p>
                      </td>
                      <td className="py-3 px-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/15 text-amber-500">
                          {typeLabel(r.by)}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-muted-foreground text-xs">
                        {formatWhen(r)}
                      </td>
                      {canDelete && (
                        <td className="py-3 px-2 text-center">
                          <button
                            onClick={() => handleDelete(r.id)}
                            disabled={deletingId === r.id}
                            className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors disabled:opacity-50"
                            title="Delete"
                          >
                            {deletingId === r.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default MissedCalls;
