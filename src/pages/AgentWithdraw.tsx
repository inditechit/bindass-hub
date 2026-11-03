import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  IndianRupee,
  Loader2,
  Wallet,
} from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StatCard from "@/components/shared/StatCard";
import { cn } from "@/lib/utils";
import { apiGet, apiUrl } from "@/lib/api";
import { toast } from "sonner";

type WithdrawStatus = "pending" | "approved" | "rejected" | "paid";

interface WithdrawRow {
  id: number;
  amount_coins: number;
  amount_balance: number;
  status: WithdrawStatus;
  admin_note?: string;
  utr?: string;
  created_at: string;
}

const statusStyle: Record<WithdrawStatus, string> = {
  pending: "bg-warning/15 text-warning border-warning/30",
  approved: "bg-primary/15 text-primary border-primary/30",
  rejected: "bg-destructive/15 text-destructive border-destructive/30",
  paid: "bg-success/15 text-success border-success/30",
};

const MIN_WITHDRAW = 100;

const AgentWithdraw = () => {
  const user = useMemo(() => {
    try {
      const raw = localStorage.getItem("astro_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const walletUserId = user?.id;

  const [balance, setBalance] = useState(0);
  const [available, setAvailable] = useState(0);
  const [held, setHeld] = useState(0);
  const [history, setHistory] = useState<WithdrawRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const refresh = useCallback(async () => {
    if (!walletUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [availJson, histJson] = await Promise.all([
        apiGet<{ status: number; data?: any }>(`/withdraw/available/${walletUserId}`),
        apiGet<{ status: number; data?: WithdrawRow[] }>(`/withdraw/me/${walletUserId}`),
      ]);

      if (availJson.status === 200 && availJson.data) {
        setBalance(Number(availJson.data.balance) || 0);
        setAvailable(
          Number(availJson.data.availableBalance ?? availJson.data.availableCoins) || 0
        );
        setHeld(Number(availJson.data.held) || 0);
      }
      setHistory(histJson.data || []);
    } catch {
      toast.error("Failed to load wallet / withdrawals");
    } finally {
      setLoading(false);
    }
  }, [walletUserId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const submitWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletUserId) return;

    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    if (value < MIN_WITHDRAW) {
      toast.error(`Minimum withdrawal is ₹${MIN_WITHDRAW}`);
      return;
    }
    if (value > available) {
      toast.error(`Max available: ₹${available}`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(apiUrl("/withdraw/request"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_user_id: walletUserId,
          amount_coins: value,
          requester_type: "agent",
        }),
      });
      const json = await res.json();
      if (res.ok || json.status === 201 || json.status === 200) {
        toast.success(json.message || "Withdrawal request submitted");
        setAmount("");
        refresh();
      } else {
        toast.error(json.message || "Request failed");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSubmitting(false);
    }
  };

  if (!walletUserId) {
    return (
      <DashboardLayout>
        <div className="p-10 text-center text-muted-foreground">
          Please log in as an agent to withdraw.
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">My Withdrawals</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Request payout from your agency commission wallet
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            title="Wallet Balance"
            value={`₹${balance.toLocaleString()}`}
            icon={Wallet}
            glow="purple"
          />
          <StatCard
            title="Available to Withdraw"
            value={`₹${available.toLocaleString()}`}
            icon={IndianRupee}
            glow="gold"
          />
          <StatCard
            title="On Hold"
            value={`₹${held.toLocaleString()}`}
            icon={ArrowDownToLine}
            glow="green"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card p-6 space-y-4">
            <h2 className="font-bold text-lg">Request Withdrawal</h2>
            <p className="text-xs text-muted-foreground">
              Minimum ₹{MIN_WITHDRAW}. Amount is held from your wallet until admin
              pays or rejects.
            </p>
            <form onSubmit={submitWithdraw} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min={MIN_WITHDRAW}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`Max ₹${available}`}
                  className="mt-1 w-full bg-muted/50 border border-border rounded-xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 ring-primary/20"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAmount(String(available))}
                  disabled={available <= 0}
                  className="px-3 py-2 text-xs rounded-lg border border-border hover:bg-muted/50 disabled:opacity-50"
                >
                  Max
                </button>
                <button
                  type="submit"
                  disabled={submitting || available < MIN_WITHDRAW}
                  className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowDownToLine className="w-4 h-4" />
                  )}
                  Submit Request
                </button>
              </div>
            </form>
          </div>

          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg">History</h2>
              <button
                onClick={refresh}
                className="text-xs text-primary hover:underline"
              >
                Refresh
              </button>
            </div>
            {loading ? (
              <div className="flex justify-center py-12 text-muted-foreground">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : history.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12 italic">
                No withdrawal requests yet.
              </p>
            ) : (
              <div className="space-y-3 max-h-[360px] overflow-y-auto">
                {history.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-muted/30 border border-border/50"
                  >
                    <div>
                      <p className="font-bold text-accent">
                        ₹{(r.amount_balance || r.amount_coins).toLocaleString()}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        #{r.id} · {new Date(r.created_at).toLocaleString("en-IN")}
                      </p>
                      {r.utr && (
                        <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
                          UTR: {r.utr}
                        </p>
                      )}
                    </div>
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-full text-[11px] font-medium border capitalize",
                        statusStyle[r.status]
                      )}
                    >
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AgentWithdraw;
