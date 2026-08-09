import { useCallback, useEffect, useState } from "react";
import { Gift, Loader2, Save, Users } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StatCard from "@/components/shared/StatCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiGet, apiSend } from "@/lib/api";
import { toast } from "sonner";

interface Partner {
  id: number;
  user_id: number;
  user_name?: string;
  user_phone?: string;
  code: string;
  referral_coins: number | string;
  commission_percent: number | string;
  total_referrals: number;
  total_referral_coins: number | string;
  earnings_balance: number | string;
  status: string;
  partner_type?: string;
}

const Affiliates = () => {
  const [rows, setRows] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const json = await apiGet<{ status: number; data?: Partner[] }>("/affiliate/partners");
      if (json.status === 200 && json.data) {
        setRows(json.data);
        setDrafts(
          Object.fromEntries(
            json.data.map((p) => [p.id, String(p.referral_coins ?? 10)])
          )
        );
      } else {
        setRows([]);
      }
    } catch {
      toast.error("Failed to load affiliates");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totalReferrals = rows.reduce((s, r) => s + (Number(r.total_referrals) || 0), 0);
  const totalCoins = rows.reduce((s, r) => s + (Number(r.total_referral_coins) || 0), 0);

  const saveCoins = async (p: Partner) => {
    const coins = parseFloat(drafts[p.id]);
    if (!Number.isFinite(coins) || coins < 0) {
      toast.error("Enter a valid coin amount");
      return;
    }
    setSavingId(p.id);
    try {
      const json = await apiSend(`/affiliate/partner/${p.id}`, "PUT", {
        referral_coins: coins,
      });
      if (json.status === 200) {
        toast.success(`Set ${coins} coins/referral for ${p.user_name || p.code}`);
        await load();
      } else {
        toast.error(json.message || "Update failed");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSavingId(null);
    }
  };

  const toggleStatus = async (p: Partner) => {
    const next = p.status === "active" ? "inactive" : "active";
    try {
      const json = await apiSend(`/affiliate/partner/${p.id}`, "PUT", { status: next });
      if (json.status === 200) {
        toast.success(`Marked ${next}`);
        await load();
      } else {
        toast.error(json.message || "Failed");
      }
    } catch {
      toast.error("Network error");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">Referrals</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Default is <strong>10 coins</strong> per referral. Override per user below — credited to their wallet when someone applies their code.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard title="Partners" value={rows.length.toString()} icon={Users} glow="purple" />
          <StatCard title="Total referrals" value={totalReferrals.toString()} icon={Gift} glow="green" />
          <StatCard title="Coins paid out" value={totalCoins.toLocaleString()} icon={Gift} glow="gold" />
        </div>

        <div className="glass-card p-5 overflow-x-auto">
          {loading ? (
            <div className="flex justify-center py-16 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground italic">No affiliate partners yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-left">
                  <th className="py-3 px-2">User</th>
                  <th className="py-3 px-2">Code</th>
                  <th className="py-3 px-2">Referrals</th>
                  <th className="py-3 px-2">Coins earned</th>
                  <th className="py-3 px-2">Coins / referral</th>
                  <th className="py-3 px-2">Status</th>
                  <th className="py-3 px-2"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-b border-border/40">
                    <td className="py-3 px-2">
                      <p className="font-medium">{p.user_name || `User #${p.user_id}`}</p>
                      <p className="text-[10px] text-muted-foreground">
                        ID {p.user_id}
                        {p.user_phone ? ` · ${p.user_phone}` : ""}
                        {p.partner_type ? ` · ${p.partner_type}` : ""}
                      </p>
                    </td>
                    <td className="py-3 px-2 font-mono text-xs">{p.code}</td>
                    <td className="py-3 px-2">{p.total_referrals || 0}</td>
                    <td className="py-3 px-2 font-bold text-accent">
                      {Number(p.total_referral_coins || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-2">
                      <Input
                        type="number"
                        min={0}
                        className="w-24 h-8"
                        value={drafts[p.id] ?? "10"}
                        onChange={(e) =>
                          setDrafts((d) => ({ ...d, [p.id]: e.target.value }))
                        }
                      />
                    </td>
                    <td className="py-3 px-2">
                      <button
                        type="button"
                        onClick={() => toggleStatus(p)}
                        className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                          p.status === "active"
                            ? "bg-green-500/15 text-green-500"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {p.status}
                      </button>
                    </td>
                    <td className="py-3 px-2">
                      <Button size="sm" disabled={savingId === p.id} onClick={() => saveCoins(p)}>
                        {savingId === p.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Save className="w-3 h-3" />
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Affiliates;
