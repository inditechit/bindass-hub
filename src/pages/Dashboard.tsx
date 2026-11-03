import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { IndianRupee, Users, MessageSquare, TrendingUp, History, Wallet, ArrowDownToLine } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StatCard from "@/components/shared/StatCard";
import StatusBadge from "@/components/shared/StatusBadge";
import { apiGet, splitFromCommission } from "@/lib/api";

interface Transaction {
  id: number;
  user_id: number;
  astrologer_id: number;
  session_id: number | null;
  transaction_type: string;
  amount: number;
  status: any;
  transaction_date: string;
  reason?: string;
  chat_commission?: string | number;
  call_commission?: string | number;
  agent_commission?: string | number;
  astro_name?: string;
  user_name?: string;
}

const SESSION_TYPES = new Set(["chat", "call", "video"]);

const Dashboard = () => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [hostNames, setHostNames] = useState<Record<string, string>>({});
  const [agentBalance, setAgentBalance] = useState<number>(0);
  const [adminWallet, setAdminWallet] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const { userType, userId } = useMemo(() => {
    try {
      const storedUser = localStorage.getItem("astro_user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        return { userType: parsed?.type || "admin", userId: parsed?.id || null };
      }
    } catch (error) {
      console.error("Failed to parse astro_user from localStorage", error);
    }
    return { userType: "admin", userId: null };
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        if (userType === "agent" && userId) {
          const [userJson, walletJson] = await Promise.all([
            apiGet<{ status: number; data?: any[] }>("/get_users"),
            apiGet<{ status: number; data?: { balance?: number } }>(`/get_single_wallet/${userId}`),
          ]);
          if (walletJson.status === 200 && walletJson.data) {
            setAgentBalance(parseFloat(String(walletJson.data.balance)) || 0);
          } else if (userJson.status === 200 && userJson.data) {
            const agentData = userJson.data.find((u: any) => u.id == userId);
            if (agentData) setAgentBalance(Number(agentData.balance || agentData.wallet_balance) || 0);
          }
        } else {
          const [sessionJson, transJson, walletJson, astroJson, usersJson] = await Promise.all([
            apiGet("/get_chat_session"),
            apiGet("/get_transaction"),
            apiGet("/get_single_wallet/1"),
            apiGet("/get_astrologer"),
            apiGet("/get_users"),
          ]);

          if (sessionJson.status === 200) setSessions(sessionJson.data || []);
          if (walletJson.status === 200) {
            setAdminWallet(parseFloat(walletJson.data?.balance) || 0);
          }

          const hosts: Record<string, string> = {};
          const byId: Record<string, any> = {};
          if (astroJson.status === 200 && Array.isArray(astroJson.data)) {
            for (const a of astroJson.data) {
              byId[a.id] = a;
              hosts[String(a.id)] = a.displayname || a.astrologer_name || `Host ${a.id}`;
            }
          }
          setHostNames(hosts);

          const users: Record<string, string> = {};
          const agentCommissionById: Record<string, number> = {};
          if (usersJson.status === 200 && Array.isArray(usersJson.data)) {
            for (const u of usersJson.data) {
              users[String(u.id)] = u.name || `User ${u.id}`;
              if (String(u.type).toLowerCase() === "agent") {
                const pct = parseFloat(String(u.zodiac_sign));
                agentCommissionById[String(u.id)] = Number.isFinite(pct) ? pct : 0;
              }
            }
          }
          setUserNames(users);

          if (transJson.status === 200) {
            setTransactions(
              (transJson.data || []).map((t: Transaction) => {
                const a = byId[t.astrologer_id];
                const skillId = String(a?.skill ?? "").split(",")[0].trim();
                const agentPct =
                  skillId && skillId !== "1" ? agentCommissionById[skillId] ?? 0 : 0;
                return {
                  ...t,
                  chat_commission: a?.chat_commission,
                  call_commission: a?.call_commission,
                  agent_commission: agentPct,
                  user_name: t.user_name || users[String(t.user_id)],
                  astro_name:
                    t.astro_name || hosts[String(t.astrologer_id)] || a?.displayname || a?.astrologer_name,
                };
              })
            );
          }
        }
      } catch (error) {
        console.error("Dashboard Fetch Error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [userType, userId]);

  const sessionTxns = transactions.filter((t) =>
    SESSION_TYPES.has(String(t.transaction_type).toLowerCase())
  );

  const totalBilled = sessionTxns.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);

  const { adminShare, performerShare, agentShare } = sessionTxns.reduce(
    (acc, t) => {
      const type = String(t.transaction_type).toLowerCase();
      const pctField = type === "call" || type === "video" ? t.call_commission : t.chat_commission;
      const { performerPct, agentPct, adminPct } = splitFromCommission(
        pctField,
        t.agent_commission
      );
      const amt = Number(t.amount) || 0;
      acc.performerShare += (amt * performerPct) / 100;
      acc.agentShare += (amt * agentPct) / 100;
      acc.adminShare += (amt * adminPct) / 100;
      return acc;
    },
    { adminShare: 0, performerShare: 0, agentShare: 0 }
  );

  const giftRevenue = transactions
    .filter((t) => String(t.transaction_type).toLowerCase().includes("gift"))
    .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);

  const mergedActivity = sessions.slice(0, 10).map((s) => {
    const sessionData = s.chatSession || s;
    const matchingTrans = transactions.find((t) => t.session_id === sessionData.id);
    const uid = String(sessionData.user_id);
    const hid = String(sessionData.astrologer_id);
    return {
      id: sessionData.id,
      userId: sessionData.user_id,
      astroId: sessionData.astrologer_id,
      userName:
        sessionData.user_name ||
        s.user?.name ||
        matchingTrans?.user_name ||
        userNames[uid] ||
        `User ${sessionData.user_id}`,
      hostName:
        sessionData.host_name ||
        s.astrologer?.displayname ||
        s.astrologer?.name ||
        matchingTrans?.astro_name ||
        hostNames[hid] ||
        `Host ${sessionData.astrologer_id}`,
      status: sessionData.status,
      time: sessionData.created_at,
      amount: matchingTrans?.amount || sessionData.amount_spent || 0,
      type: matchingTrans?.transaction_type || sessionData.session_type || "N/A",
    };
  });

  if (loading) return <div className="p-10 text-center animate-pulse">Loading Analytics...</div>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">Live Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {userType === "agent"
              ? "Your agency wallet — credited from your hosts’ sessions"
              : "Chat/call revenue split — host / agency / admin"}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {userType === "agent" ? (
            <>
              <StatCard
                title="My Wallet Balance"
                value={`₹${agentBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                subtitle="Agency commission from hosted sessions"
                icon={Wallet}
                glow="gold"
              />
              <Link
                to="/my-withdraw"
                className="glass-card p-5 flex flex-col justify-between hover:border-primary/40 border border-transparent transition-all group"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    Withdraw
                  </p>
                  <ArrowDownToLine className="w-4 h-4 text-primary group-hover:translate-y-0.5 transition-transform" />
                </div>
                <p className="text-lg font-bold mt-3 text-primary">Request payout →</p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Submit a withdrawal from your agency wallet
                </p>
              </Link>
            </>
          ) : (
            <>
              <StatCard
                title="Admin Wallet"
                value={`₹${adminWallet.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                subtitle="Platform share received"
                icon={Wallet}
                glow="gold"
              />
              <StatCard
                title="Session Billed"
                value={`₹${totalBilled.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                subtitle={`Admin ~₹${adminShare.toFixed(0)} · Hosts ~₹${performerShare.toFixed(0)} · Agency ~₹${agentShare.toFixed(0)}`}
                icon={IndianRupee}
                glow="purple"
              />
              <StatCard
                title="Active Sessions"
                value={sessions
                  .filter((s) => (s.chatSession || s)?.status === "In Progress")
                  .length.toString()}
                subtitle="Currently Live"
                icon={MessageSquare}
                glow="green"
              />
              <StatCard
                title="Gift Volume"
                value={`₹${giftRevenue.toLocaleString()}`}
                subtitle="Gift transactions"
                icon={TrendingUp}
                glow="purple"
              />
            </>
          )}
        </div>

        {userType !== "agent" && (
          <>
            <div className="glass-card p-5">
              <h2 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                Recent Chat Sessions & Payments
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-3 px-2 font-medium">Session</th>
                      <th className="text-left py-3 px-2 font-medium">User</th>
                      <th className="text-left py-3 px-2 font-medium">Host</th>
                      <th className="text-left py-3 px-2 font-medium">Type</th>
                      <th className="text-left py-3 px-2 font-medium">Status</th>
                      <th className="text-right py-3 px-2 font-medium">Session Cost</th>
                      <th className="text-left py-3 px-2 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mergedActivity.map((act) => (
                      <tr key={act.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-2 font-mono text-xs">#{act.id}</td>
                        <td className="py-3 px-2">
                          <p className="font-medium text-foreground">{act.userName}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">ID {act.userId}</p>
                        </td>
                        <td className="py-3 px-2">
                          <p className="font-medium text-foreground">{act.hostName}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">ID {act.astroId}</p>
                        </td>
                        <td className="py-3 px-2 text-xs capitalize">{act.type}</td>
                        <td className="py-3 px-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              act.status === "In Progress"
                                ? "bg-green-500/20 text-green-500"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {act.status}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right text-accent font-bold">₹{act.amount}</td>
                        <td className="py-3 px-2 text-muted-foreground text-xs">
                          {act.time ? new Date(act.time).toLocaleString() : "—"}
                        </td>
                      </tr>
                    ))}
                    {mergedActivity.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-muted-foreground">
                          No recent sessions.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="glass-card p-5">
              <h2 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
                <Users className="w-4 h-4 text-accent" />
                Live Transaction Feed
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-3 px-2 font-medium">User / Host</th>
                      <th className="text-right py-3 px-2 font-medium">Billed</th>
                      <th className="text-right py-3 px-2 font-medium">Host</th>
                      <th className="text-right py-3 px-2 font-medium">Agency</th>
                      <th className="text-right py-3 px-2 font-medium">Admin</th>
                      <th className="text-left py-3 px-2 font-medium">Type</th>
                      <th className="text-left py-3 px-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.slice(0, 12).map((t) => {
                      const type = String(t.transaction_type).toLowerCase();
                      const isSession = SESSION_TYPES.has(type);
                      const pctField =
                        type === "call" || type === "video" ? t.call_commission : t.chat_commission;
                      const { performerPct, agentPct, adminPct } = splitFromCommission(
                        pctField,
                        t.agent_commission
                      );
                      const amt = Number(t.amount) || 0;
                      return (
                        <tr key={t.id} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-3 px-2 text-foreground font-medium">
                            {t.user_name || `User ${t.user_id}`}
                            <span className="block text-[10px] text-muted-foreground">
                              {t.astro_name || `Host ${t.astrologer_id}`}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-right font-bold">₹{amt}</td>
                          <td className="py-3 px-2 text-right text-success font-bold">
                            {isSession ? `₹${((amt * performerPct) / 100).toFixed(2)}` : "—"}
                          </td>
                          <td className="py-3 px-2 text-right text-info font-bold">
                            {isSession && agentPct > 0
                              ? `₹${((amt * agentPct) / 100).toFixed(2)}`
                              : isSession
                                ? "₹0"
                                : "—"}
                          </td>
                          <td className="py-3 px-2 text-right text-warning font-bold">
                            {isSession ? `₹${((amt * adminPct) / 100).toFixed(2)}` : "—"}
                          </td>
                          <td className="py-3 px-2 text-muted-foreground capitalize text-xs">
                            {type.replace("_", " ")}
                          </td>
                          <td className="py-3 px-2">
                            <StatusBadge status={t.status} />
                          </td>
                        </tr>
                      );
                    })}
                    {transactions.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-muted-foreground">
                          No recent transactions.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
