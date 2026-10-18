import { useEffect, useMemo, useState } from "react";
import { TrendingUp, IndianRupee, Save, Loader2, Info } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiGet, apiSend, splitFromCommission } from "@/lib/api";
import { toast } from "sonner";

interface Performer {
  id: number;
  displayname?: string;
  astrologer_name?: string;
  chat_price_m?: string | number;
  call_price_m?: string | number;
  chat_commission?: string | number;
  call_commission?: string | number;
}

const CommissionEngine = () => {
  const [performers, setPerformers] = useState<Performer[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<
    Record<number, { chat_commission: string; call_commission: string }>
  >({});

  const load = async () => {
    setLoading(true);
    try {
      const json = await apiGet<{ status: number; data?: Performer[] }>("/get_astrologer");
      if (json.status === 200 && json.data) {
        setPerformers(json.data);
        setDrafts(
          Object.fromEntries(
            json.data.map((p) => [
              p.id,
              {
                chat_commission: String(p.chat_commission ?? "40"),
                call_commission: String(p.call_commission ?? "40"),
              },
            ])
          )
        );
      }
    } catch {
      toast.error("Failed to load hosts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const averages = useMemo(() => {
    if (!performers.length) return { chat: 40, call: 40 };
    const chat =
      performers.reduce((s, p) => s + (parseFloat(String(p.chat_commission)) || 40), 0) /
      performers.length;
    const call =
      performers.reduce((s, p) => s + (parseFloat(String(p.call_commission)) || 40), 0) /
      performers.length;
    return { chat, call };
  }, [performers]);

  const saveRow = async (p: Performer) => {
    const draft = drafts[p.id];
    if (!draft) return;
    setSavingId(p.id);
    try {
      const json = await apiSend(`/update_astrologer/${p.id}`, "PUT", {
        ...p,
        chat_commission: draft.chat_commission,
        call_commission: draft.call_commission,
      });
      if (json?.status === 200 || json?.message) {
        toast.success(`Saved split for ${p.displayname || p.astrologer_name}`);
        await load();
      } else {
        toast.error(json?.message || "Save failed");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">Commission Split</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Per-minute chat/call: set what the <strong>host</strong> gets. Linked agencies take their
            commission % next; admin gets the remainder.
          </p>
        </div>

        <div className="glass-card p-4 flex gap-3 items-start text-sm text-muted-foreground">
          <Info className="w-4 h-4 mt-0.5 text-primary shrink-0" />
          <p>
            Example: ₹50/min, host <strong>40%</strong>, agency <strong>10%</strong> → host ₹20,
            agency ₹5, admin ₹25. Agency % is set on the Agents page. Hosts with agency = Admin (skill 1)
            skip the agency cut.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="glass-card p-5">
            <h3 className="font-display font-semibold text-sm mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              Avg Chat Split
            </h3>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground">Host</p>
                <p className="text-lg font-bold text-success">{averages.chat.toFixed(0)}%</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground">Admin</p>
                <p className="text-lg font-bold text-warning">{(100 - averages.chat).toFixed(0)}%</p>
              </div>
            </div>
          </div>
          <div className="glass-card p-5">
            <h3 className="font-display font-semibold text-sm mb-3 flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-accent" />
              Avg Call Split
            </h3>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground">Host</p>
                <p className="text-lg font-bold text-success">{averages.call.toFixed(0)}%</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground">Admin</p>
                <p className="text-lg font-bold text-warning">{(100 - averages.call).toFixed(0)}%</p>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card p-5 overflow-x-auto">
          {loading ? (
            <div className="flex justify-center py-16 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-left">
                  <th className="py-3 px-2">Host</th>
                  <th className="py-3 px-2">Chat ₹/m</th>
                  <th className="py-3 px-2">Chat host %</th>
                  <th className="py-3 px-2">Admin chat %</th>
                  <th className="py-3 px-2">Call ₹/m</th>
                  <th className="py-3 px-2">Call host %</th>
                  <th className="py-3 px-2">Admin call %</th>
                  <th className="py-3 px-2"></th>
                </tr>
              </thead>
              <tbody>
                {performers.map((p) => {
                  const draft = drafts[p.id] || {
                    chat_commission: "40",
                    call_commission: "40",
                  };
                  const chatSplit = splitFromCommission(draft.chat_commission);
                  const callSplit = splitFromCommission(draft.call_commission);
                  return (
                    <tr key={p.id} className="border-b border-border/40">
                      <td className="py-3 px-2 font-medium">
                        {p.displayname || p.astrologer_name || `#${p.id}`}
                      </td>
                      <td className="py-3 px-2">₹{p.chat_price_m || 0}</td>
                      <td className="py-3 px-2">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          className="w-20 h-8"
                          value={draft.chat_commission}
                          onChange={(e) =>
                            setDrafts((d) => ({
                              ...d,
                              [p.id]: { ...draft, chat_commission: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td className="py-3 px-2 text-warning font-bold">{chatSplit.adminPct}%</td>
                      <td className="py-3 px-2">₹{p.call_price_m || 0}</td>
                      <td className="py-3 px-2">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          className="w-20 h-8"
                          value={draft.call_commission}
                          onChange={(e) =>
                            setDrafts((d) => ({
                              ...d,
                              [p.id]: { ...draft, call_commission: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td className="py-3 px-2 text-warning font-bold">{callSplit.adminPct}%</td>
                      <td className="py-3 px-2">
                        <Button
                          size="sm"
                          disabled={savingId === p.id}
                          onClick={() => saveRow(p)}
                        >
                          {savingId === p.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Save className="w-3 h-3" />
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default CommissionEngine;
