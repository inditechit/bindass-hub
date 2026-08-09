import { useCallback, useEffect, useState } from "react";
import { CreditCard, IndianRupee, TrendingUp, Search, Loader2, RefreshCw } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StatCard from "@/components/shared/StatCard";
import StatusBadge from "@/components/shared/StatusBadge";
import { apiGet } from "@/lib/api";

interface RechargeData {
  id: number;
  user_id: number;
  amount: number;
  currency: string;
  status: string;
  transaction_date: string;
  order_id: string;
  user_name: string;
  user_phone?: string;
  reason: string;
  discount: string;
  created_at: string;
  session_id?: string | number;
}

const Recharges = () => {
  const [recharges, setRecharges] = useState<RechargeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("all");
  const [userId, setUserId] = useState("");
  const [meta, setMeta] = useState({
    total: 0,
    success_total: 0,
    pending_count: 0,
  });

  const fetchRecharges = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("status", status);
      params.set("limit", "200");
      if (userId.trim()) params.set("user_id", userId.trim());

      const json = await apiGet<{
        status: number;
        data?: RechargeData[];
        meta?: { total: number; success_total: number; pending_count: number };
      }>(`/get_all_recharges?${params.toString()}`);

      if (json.status === 200) {
        setRecharges(json.data || []);
        setMeta({
          total: json.meta?.total || 0,
          success_total: json.meta?.success_total || 0,
          pending_count: json.meta?.pending_count || 0,
        });
      } else {
        setRecharges([]);
        setMeta({ total: 0, success_total: 0, pending_count: 0 });
      }
    } catch (error) {
      console.error("Error fetching recharges:", error);
      setRecharges([]);
    } finally {
      setLoading(false);
    }
  }, [status, userId]);

  useEffect(() => {
    fetchRecharges();
  }, [fetchRecharges]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRecharges();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold">Recharge Tracking</h1>
            <p className="text-sm text-muted-foreground mt-1">
              All wallet top-ups across users (Razorpay)
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
            <select
              className="bg-muted/50 border border-border rounded-lg px-3 py-2 text-sm outline-none"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All status</option>
              <option value="success">Success</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <input
                type="text"
                placeholder="Filter by User ID"
                className="bg-muted/50 border border-border rounded-lg pl-10 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/20 w-40"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={fetchRecharges}
              className="border border-border px-3 py-2 rounded-lg text-sm hover:bg-muted/50"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            title="Total Records"
            value={meta.total.toString()}
            icon={CreditCard}
            glow="purple"
          />
          <StatCard
            title="Success Amount"
            value={`₹${Number(meta.success_total).toLocaleString()}`}
            icon={IndianRupee}
            glow="gold"
          />
          <StatCard
            title="Pending"
            value={meta.pending_count.toString()}
            icon={TrendingUp}
            glow="green"
          />
        </div>

        <div className="glass-card p-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin mb-2" />
              <p>Fetching recharge history...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-left">
                    <th className="py-3 px-2 font-medium">User</th>
                    <th className="py-3 px-2 font-medium">Order ID</th>
                    <th className="py-3 px-2 font-medium">Coins</th>
                    <th className="py-3 px-2 text-right font-medium">Amount</th>
                    <th className="py-3 px-2 font-medium">Status</th>
                    <th className="py-3 px-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recharges.length > 0 ? (
                    recharges.map((r) => (
                      <tr
                        key={r.id}
                        className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                      >
                        <td className="py-3 px-2">
                          <p className="font-medium text-foreground">
                            {r.user_name || `User #${r.user_id}`}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            ID {r.user_id}
                            {r.user_phone ? ` · ${r.user_phone}` : ""}
                          </p>
                        </td>
                        <td className="py-3 px-2 font-mono text-[11px] text-muted-foreground max-w-[180px] truncate">
                          {r.order_id || "—"}
                        </td>
                        <td className="py-3 px-2 text-muted-foreground">
                          {r.session_id || r.reason || "—"}
                        </td>
                        <td className="py-3 px-2 text-right text-accent font-bold">
                          ₹{Number(r.amount || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-2">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="py-3 px-2 text-muted-foreground text-xs">
                          {new Date(r.created_at || r.transaction_date).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-muted-foreground italic">
                        No recharge records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Recharges;
