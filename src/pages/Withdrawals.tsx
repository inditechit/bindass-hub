import { useEffect, useState } from "react";
import {
  ArrowDownCircle,
  CheckCircle2,
  IndianRupee,
  Loader2,
  XCircle,
} from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StatCard from "@/components/shared/StatCard";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const API = `${(import.meta as any).env?.VITE_API_BASE || "https://astroapi.inditechit.com"}/api`;

type WithdrawStatus = "pending" | "approved" | "rejected" | "paid";

interface WithdrawRow {
  id: number;
  astrologer_id: number;
  wallet_user_id: number;
  amount_coins: number;
  amount_balance: number;
  status: WithdrawStatus;
  requester_type?: "host" | "agent";
  admin_note?: string;
  utr?: string;
  astrologer_name?: string;
  requester_name?: string;
  created_at: string;
  updated_at: string;
}

const statusStyle: Record<WithdrawStatus, string> = {
  pending: "bg-warning/15 text-warning border-warning/30",
  approved: "bg-primary/15 text-primary border-primary/30",
  rejected: "bg-destructive/15 text-destructive border-destructive/30",
  paid: "bg-success/15 text-success border-success/30",
};

const Withdrawals = () => {
  const [rows, setRows] = useState<WithdrawRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("pending");
  const [actionId, setActionId] = useState<number | null>(null);
  const [utrInput, setUtrInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [payModalId, setPayModalId] = useState<number | null>(null);

  const fetchRows = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/withdraw/requests?status=${filter}`);
      const json = await res.json();
      setRows(json.data || []);
    } catch {
      setRows([]);
      toast.error("Failed to load withdrawal requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
  }, [filter]);

  const runAction = async (
    id: number,
    action: "approve" | "reject" | "paid",
    body: Record<string, string> = {}
  ) => {
    setActionId(id);
    try {
      const res = await fetch(`${API}/withdraw/${id}/${action}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (res.ok) {
        toast.success(json.message || "Updated");
        setPayModalId(null);
        setUtrInput("");
        setNoteInput("");
        fetchRows();
      } else {
        toast.error(json.message || "Action failed");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setActionId(null);
    }
  };

  const pendingCount = rows.filter((r) => r.status === "pending").length;
  const pendingAmount = rows
    .filter((r) => r.status === "pending")
    .reduce((s, r) => s + (r.amount_balance || r.amount_coins), 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold">Withdrawal Requests</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Review host and agent payout requests and mark bank transfers
            </p>
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="bg-muted/50 border border-border rounded-lg px-4 py-2 text-sm outline-none"
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="paid">Paid</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            title="In this view"
            value={rows.length.toString()}
            icon={ArrowDownCircle}
            glow="purple"
          />
          <StatCard
            title="Pending (filtered)"
            value={pendingCount.toString()}
            icon={IndianRupee}
            glow="gold"
          />
          <StatCard
            title="Pending amount"
            value={`₹${pendingAmount.toLocaleString()}`}
            icon={CheckCircle2}
            glow="green"
          />
        </div>

        <div className="glass-card p-5">
          {loading ? (
            <div className="flex flex-col items-center py-20 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin mb-2" />
              <p>Loading requests…</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-left">
                    <th className="py-3 px-2">Requester</th>
                    <th className="py-3 px-2">Type</th>
                    <th className="py-3 px-2 text-right">Amount (₹)</th>
                    <th className="py-3 px-2">Status</th>
                    <th className="py-3 px-2">Date</th>
                    <th className="py-3 px-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? (
                    rows.map((r) => (
                      <tr
                        key={r.id}
                        className="border-b border-border/50 hover:bg-muted/30"
                      >
                        <td className="py-3 px-2">
                          <p className="font-medium">
                            {r.requester_name || r.astrologer_name || "—"}
                          </p>
                          <p className="text-[10px] text-muted-foreground font-mono">
                            #{r.id} · wallet {r.wallet_user_id}
                          </p>
                        </td>
                        <td className="py-3 px-2">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                              r.requester_type === "agent"
                                ? "bg-purple-500/15 text-purple-400 border-purple-500/30"
                                : "bg-sky-500/15 text-sky-400 border-sky-500/30"
                            )}
                          >
                            {r.requester_type === "agent" ? "Agent" : "Host"}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right font-bold text-accent">
                          ₹{(r.amount_balance || r.amount_coins).toLocaleString()}
                        </td>
                        <td className="py-3 px-2">
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[11px] font-medium border capitalize",
                              statusStyle[r.status]
                            )}
                          >
                            {r.status}
                          </span>
                          {r.utr && (
                            <p className="text-[10px] text-muted-foreground mt-1 font-mono">
                              {r.utr}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-2 text-xs text-muted-foreground">
                          {new Date(r.created_at).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex justify-end gap-2 flex-wrap">
                            {r.status === "pending" && (
                              <>
                                <button
                                  disabled={actionId === r.id}
                                  onClick={() => runAction(r.id, "approve")}
                                  className="text-xs px-3 py-1.5 rounded-md bg-primary/15 text-primary hover:bg-primary/25"
                                >
                                  Approve
                                </button>
                                <button
                                  disabled={actionId === r.id}
                                  onClick={() =>
                                    runAction(r.id, "reject", {
                                      admin_note: "Rejected by admin",
                                    })
                                  }
                                  className="text-xs px-3 py-1.5 rounded-md bg-destructive/15 text-destructive hover:bg-destructive/25"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {(r.status === "pending" || r.status === "approved") && (
                              <button
                                disabled={actionId === r.id}
                                onClick={() => {
                                  setPayModalId(r.id);
                                  setUtrInput(r.utr || "");
                                }}
                                className="text-xs px-3 py-1.5 rounded-md bg-success/15 text-success hover:bg-success/25"
                              >
                                Mark paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-muted-foreground italic">
                        No withdrawal requests in this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {payModalId !== null && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4">
              <h3 className="font-bold text-lg">Mark withdrawal #{payModalId} as paid</h3>
              <div>
                <label className="text-xs text-muted-foreground">UTR / payment reference *</label>
                <input
                  className="w-full mt-1 bg-muted/50 border border-border rounded-lg px-3 py-2 text-sm"
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value)}
                  placeholder="e.g. UTR123456789"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Admin note (optional)</label>
                <input
                  className="w-full mt-1 bg-muted/50 border border-border rounded-lg px-3 py-2 text-sm"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setPayModalId(null)}
                  className="px-4 py-2 text-sm rounded-lg border border-border"
                >
                  Cancel
                </button>
                <button
                  disabled={!utrInput.trim() || actionId === payModalId}
                  onClick={() =>
                    runAction(payModalId, "paid", {
                      utr: utrInput.trim(),
                      admin_note: noteInput,
                    })
                  }
                  className="px-4 py-2 text-sm rounded-lg bg-success text-success-foreground"
                >
                  Confirm paid
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Withdrawals;
