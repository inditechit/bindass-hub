import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Star,
  Clock,
  IndianRupee,
  Trophy,
  Loader2,
  MessageSquare,
  Gift,
  TrendingUp,
} from "lucide-react";
import { apiGet, splitFromCommission } from "@/lib/api";

type PeriodFilter = "day" | "week" | "month" | "custom";

interface HostRow {
  id: number;
  name: string;
  img?: string;
  rating: number;
  earnings: number;
  giftEarnings: number;
  sessions: number;
  minutes: number;
  onlineMinutes: number;
  score: number;
  factors: {
    earningsScore: number;
    minutesScore: number;
    sessionsScore: number;
    ratingScore: number;
    giftsScore: number;
    onlineScore: number;
  };
  daily: { date: string; minutes: number; onlineMinutes: number; earnings: number }[];
}

const toYmd = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const rangeForPeriod = (period: PeriodFilter): { start: string; end: string } => {
  const now = new Date();
  const end = toYmd(now);
  if (period === "week") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { start: toYmd(start), end };
  }
  if (period === "month") {
    return { start: toYmd(new Date(now.getFullYear(), now.getMonth(), 1)), end };
  }
  // day
  return { start: end, end };
};

interface ClientRow {
  id: number;
  name: string;
  recharge: number;
  used: number;
  sessions: number;
  score: number;
}

const SESSION_TYPES = new Set(["chat", "call", "video"]);

const inRange = (dateStr: string | undefined | null, start: string, end: string) => {
  if (!dateStr) return !start && !end;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  if (start && d < new Date(`${start}T00:00:00`)) return false;
  if (end && d > new Date(`${end}T23:59:59`)) return false;
  return true;
};

const sessionMinutes = (start?: string | null, end?: string | null) => {
  if (!start || !end) return 0;
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return 0;
  return Math.max(0, Math.round((b - a) / 60000));
};

const norm = (value: number, max: number) => {
  if (!max || max <= 0) return 0;
  return Math.min(100, (value / max) * 100);
};

const formatLoginTime = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${m}m`;
};

const Leaderboard = () => {
  const initialRange = rangeForPeriod("day");
  const [period, setPeriod] = useState<PeriodFilter>("day");
  const [startDate, setStartDate] = useState(initialRange.start);
  const [endDate, setEndDate] = useState(initialRange.end);
  const [loading, setLoading] = useState(true);

  const [hostsRaw, setHostsRaw] = useState<any[]>([]);
  const [usersRaw, setUsersRaw] = useState<any[]>([]);
  const [txns, setTxns] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [gifts, setGifts] = useState<any[]>([]);
  const [recharges, setRecharges] = useState<any[]>([]);
  const [onlineByHost, setOnlineByHost] = useState<
    Map<number, { minutes: number; daily: { date: string; online_minutes: number }[] }>
  >(new Map());

  const [selectedHost, setSelectedHost] = useState<HostRow | null>(null);

  const applyPeriod = (next: PeriodFilter) => {
    setPeriod(next);
    if (next === "custom") return;
    const range = rangeForPeriod(next);
    setStartDate(range.start);
    setEndDate(range.end);
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const onlineQuery =
          period === "custom"
            ? `/host_online_time?start=${startDate}&end=${endDate}`
            : `/host_online_time?period=${period}`;

        const [hosts, users, transactions, chatSessions, giftJson, rechargeJson, onlineJson] =
          await Promise.all([
            apiGet("/get_astrologer"),
            apiGet("/get_users"),
            apiGet("/get_transaction"),
            apiGet("/get_chat_session"),
            apiGet("/get_gift/0").catch(() => ({ status: 404, data: [] })),
            apiGet("/get_all_recharges?status=all&limit=500").catch(() =>
              apiGet("/get_recharge/0").catch(() => ({ status: 404, data: [] }))
            ),
            apiGet(onlineQuery).catch(() => ({ status: 404, data: [] })),
          ]);

        if (hosts.status === 200) setHostsRaw(hosts.data || []);
        if (users.status === 200) {
          setUsersRaw((users.data || []).filter((u: any) => u.type === "user"));
        }
        if (transactions.status === 200) setTxns(transactions.data || []);
        if (chatSessions.status === 200) setSessions(chatSessions.data || []);
        if (giftJson.status === 200) setGifts(giftJson.data || []);
        if (rechargeJson.status === 200) setRecharges(rechargeJson.data || []);

        const map = new Map<
          number,
          { minutes: number; daily: { date: string; online_minutes: number }[] }
        >();
        if (onlineJson.status === 200 && Array.isArray(onlineJson.data)) {
          for (const row of onlineJson.data) {
            map.set(Number(row.astrologer_id), {
              minutes: Number(row.online_minutes) || 0,
              daily: row.daily || [],
            });
          }
        }
        setOnlineByHost(map);
      } catch (err) {
        console.error("Leaderboard fetch failed", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [period, startDate, endDate]);

  const hostLeaderboard = useMemo(() => {
    const byHost = new Map<number, HostRow>();
    const hostMeta = new Map<number, { chat_commission: any; call_commission: any }>();

    for (const h of hostsRaw) {
      const id = Number(h.id);
      hostMeta.set(id, {
        chat_commission: h.chat_commission,
        call_commission: h.call_commission,
      });
      const online = onlineByHost.get(id);
      byHost.set(id, {
        id,
        name: h.displayname || h.astrologer_name || `Host ${h.id}`,
        img: h.img_url,
        rating: parseFloat(String(h.rating)) || 0,
        earnings: 0,
        giftEarnings: 0,
        sessions: 0,
        minutes: 0,
        onlineMinutes: online?.minutes || 0,
        score: 0,
        factors: {
          earningsScore: 0,
          minutesScore: 0,
          sessionsScore: 0,
          ratingScore: 0,
          giftsScore: 0,
          onlineScore: 0,
        },
        daily: [],
      });
    }

    const dailyMap = new Map<
      number,
      Map<string, { minutes: number; onlineMinutes: number; earnings: number }>
    >();

    const bumpDaily = (
      hostId: number,
      dateKey: string,
      mins: number,
      earn: number,
      onlineMins = 0
    ) => {
      if (!dailyMap.has(hostId)) dailyMap.set(hostId, new Map());
      const m = dailyMap.get(hostId)!;
      const cur = m.get(dateKey) || { minutes: 0, onlineMinutes: 0, earnings: 0 };
      cur.minutes += mins;
      cur.onlineMinutes += onlineMins;
      cur.earnings += earn;
      m.set(dateKey, cur);
    };

    for (const [hostId, online] of onlineByHost) {
      if (!byHost.has(hostId)) continue;
      for (const d of online.daily || []) {
        if (d.date) bumpDaily(hostId, d.date, 0, 0, Number(d.online_minutes) || 0);
      }
    }

    for (const t of txns) {
      const type = String(t.transaction_type || "").toLowerCase();
      const hostId = Number(t.astrologer_id);
      if (!hostId || !byHost.has(hostId)) continue;
      if (!inRange(t.transaction_date || t.created_at, startDate, endDate)) continue;

      const amount = Number(t.amount) || 0;
      const row = byHost.get(hostId)!;
      const meta = hostMeta.get(hostId);

      if (SESSION_TYPES.has(type)) {
        const commissionField =
          type === "call" || type === "video"
            ? meta?.call_commission ?? t.call_commission
            : meta?.chat_commission ?? t.chat_commission;
        const { performerPct } = splitFromCommission(commissionField);
        const hostEarn = (amount * performerPct) / 100;
        row.earnings += hostEarn;
        const dateKey = String(t.transaction_date || t.created_at || "").slice(0, 10);
        if (dateKey) bumpDaily(hostId, dateKey, 0, hostEarn);
      }
    }

    for (const g of gifts) {
      const hostId = Number(g.astrologer_id);
      if (!hostId || !byHost.has(hostId)) continue;
      if (!inRange(g.transaction_date || g.created_at, startDate, endDate)) continue;
      const amt = Number(g.amount) || 0;
      byHost.get(hostId)!.giftEarnings += amt;
      const dateKey = String(g.transaction_date || g.created_at || "").slice(0, 10);
      if (dateKey) bumpDaily(hostId, dateKey, 0, amt);
    }

    for (const s of sessions) {
      const cs = s.chatSession || s;
      const hostId = Number(cs.astrologer_id);
      if (!hostId || !byHost.has(hostId)) continue;
      if (!inRange(cs.created_at || cs.start_time, startDate, endDate)) continue;
      const mins = sessionMinutes(cs.start_time, cs.end_time);
      const row = byHost.get(hostId)!;
      row.sessions += 1;
      row.minutes += mins;
      const dateKey = String(cs.created_at || cs.start_time || "").slice(0, 10);
      if (dateKey) bumpDaily(hostId, dateKey, mins, 0);
    }

    const rows = Array.from(byHost.values());
    const maxEarn = Math.max(0, ...rows.map((r) => r.earnings));
    const maxMins = Math.max(0, ...rows.map((r) => r.minutes));
    const maxSess = Math.max(0, ...rows.map((r) => r.sessions));
    const maxRate = Math.max(0, ...rows.map((r) => r.rating));
    const maxGift = Math.max(0, ...rows.map((r) => r.giftEarnings));
    const maxOnline = Math.max(0, ...rows.map((r) => r.onlineMinutes));

    for (const r of rows) {
      const earningsScore = norm(r.earnings, maxEarn);
      const minutesScore = norm(r.minutes, maxMins);
      const sessionsScore = norm(r.sessions, maxSess);
      const ratingScore = norm(r.rating, maxRate || 5);
      const giftsScore = norm(r.giftEarnings, maxGift);
      const onlineScore = norm(r.onlineMinutes, maxOnline);

      // Earnings 35%, talk 20%, online 15%, sessions 15%, rating 10%, gifts 5%
      r.factors = {
        earningsScore,
        minutesScore,
        sessionsScore,
        ratingScore,
        giftsScore,
        onlineScore,
      };
      r.score =
        earningsScore * 0.35 +
        minutesScore * 0.2 +
        onlineScore * 0.15 +
        sessionsScore * 0.15 +
        ratingScore * 0.1 +
        giftsScore * 0.05;

      const dmap = dailyMap.get(r.id);
      if (dmap) {
        r.daily = Array.from(dmap.entries())
          .map(([date, v]) => ({
            date,
            minutes: v.minutes,
            onlineMinutes: v.onlineMinutes,
            earnings: v.earnings,
          }))
          .sort((a, b) => (a.date < b.date ? 1 : -1))
          .slice(0, 20);
      }
    }

    return rows
      .filter(
        (r) =>
          r.earnings > 0 ||
          r.sessions > 0 ||
          r.giftEarnings > 0 ||
          r.minutes > 0 ||
          r.onlineMinutes > 0
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);
  }, [hostsRaw, txns, sessions, gifts, startDate, endDate, onlineByHost]);

  const clientLeaderboard = useMemo(() => {
    const byUser = new Map<number, ClientRow>();

    for (const u of usersRaw) {
      byUser.set(Number(u.id), {
        id: Number(u.id),
        name: u.name || u.displayname || `User ${u.id}`,
        recharge: 0,
        used: 0,
        sessions: 0,
        score: 0,
      });
    }

    for (const r of recharges) {
      const uid = Number(r.user_id);
      if (!uid) continue;
      if (!inRange(r.transaction_date || r.created_at, startDate, endDate)) continue;
      const status = String(r.status || "").toLowerCase();
      if (status && status !== "success" && status !== "completed" && status !== "paid" && status !== "1") {
        // still count if no clear failure
        if (status === "failed" || status === "pending" || status === "cancelled") continue;
      }
      if (!byUser.has(uid)) {
        byUser.set(uid, {
          id: uid,
          name: r.user_name || `User ${uid}`,
          recharge: 0,
          used: 0,
          sessions: 0,
          score: 0,
        });
      }
      byUser.get(uid)!.recharge += Number(r.amount) || 0;
    }

    for (const t of txns) {
      const uid = Number(t.user_id);
      const type = String(t.transaction_type || "").toLowerCase();
      if (!uid || !SESSION_TYPES.has(type)) continue;
      if (!inRange(t.transaction_date || t.created_at, startDate, endDate)) continue;
      if (!byUser.has(uid)) {
        byUser.set(uid, {
          id: uid,
          name: t.user_name || `User ${uid}`,
          recharge: 0,
          used: 0,
          sessions: 0,
          score: 0,
        });
      }
      byUser.get(uid)!.used += Number(t.amount) || 0;
    }

    for (const s of sessions) {
      const cs = s.chatSession || s;
      const uid = Number(cs.user_id);
      if (!uid) continue;
      if (!inRange(cs.created_at || cs.start_time, startDate, endDate)) continue;
      if (!byUser.has(uid)) {
        byUser.set(uid, {
          id: uid,
          name: `User ${uid}`,
          recharge: 0,
          used: 0,
          sessions: 0,
          score: 0,
        });
      }
      byUser.get(uid)!.sessions += 1;
    }

    const rows = Array.from(byUser.values());
    const maxR = Math.max(0, ...rows.map((r) => r.recharge));
    const maxU = Math.max(0, ...rows.map((r) => r.used));
    const maxS = Math.max(0, ...rows.map((r) => r.sessions));

    for (const r of rows) {
      r.score = norm(r.recharge, maxR) * 0.4 + norm(r.used, maxU) * 0.35 + norm(r.sessions, maxS) * 0.25;
    }

    return rows
      .filter((r) => r.recharge > 0 || r.used > 0 || r.sessions > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);
  }, [usersRaw, recharges, txns, sessions, startDate, endDate]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold">Leaderboard</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Ranked by earnings, talk time, online time, sessions, rating & gifts
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2">
            <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-xl border border-border">
              {(
                [
                  { key: "day", label: "Today" },
                  { key: "week", label: "Week" },
                  { key: "month", label: "Month" },
                  { key: "custom", label: "Custom" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => applyPeriod(opt.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    period === opt.key
                      ? "bg-primary text-primary-foreground shadow"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setPeriod("custom");
                  setStartDate(e.target.value);
                }}
                className="bg-muted/50 border border-border rounded-lg px-3 py-2 text-sm outline-none"
              />
              <span className="text-muted-foreground text-sm">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setPeriod("custom");
                  setEndDate(e.target.value);
                }}
                className="bg-muted/50 border border-border rounded-lg px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>
        </div>

        <div className="glass-card p-4 text-xs text-muted-foreground flex flex-wrap gap-4">
          <span className="flex items-center gap-1">
            <IndianRupee className="w-3.5 h-3.5 text-success" /> Earnings 35%
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-primary" /> Talk time 20%
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-cyan-400" /> Online time 15%
          </span>
          <span className="flex items-center gap-1">
            <MessageSquare className="w-3.5 h-3.5 text-info" /> Sessions 15%
          </span>
          <span className="flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-warning" /> Rating 10%
          </span>
          <span className="flex items-center gap-1">
            <Gift className="w-3.5 h-3.5 text-accent" /> Gifts 5%
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-20 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Hosts */}
            <div className="glass-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Trophy className="text-yellow-500 w-5 h-5" />
                <h2 className="font-bold text-lg">Top Hosts</h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground text-left">
                      <th className="py-3 px-2">Rank</th>
                      <th className="py-3 px-2">Host</th>
                      <th className="py-3 px-2">Score</th>
                      <th className="py-3 px-2">Earn</th>
                      <th className="py-3 px-2">Online</th>
                      <th className="py-3 px-2">Talk</th>
                      <th className="py-3 px-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {hostLeaderboard.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-muted-foreground">
                          No host activity in this range
                        </td>
                      </tr>
                    ) : (
                      hostLeaderboard.map((p, index) => (
                        <tr key={p.id} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-3 px-2 font-bold">#{index + 1}</td>
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-2">
                              {p.img ? (
                                <img src={p.img} alt="" className="w-8 h-8 rounded-full object-cover" />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-primary/20 text-primary text-xs font-bold flex items-center justify-center">
                                  {p.name.slice(0, 1)}
                                </div>
                              )}
                              <div>
                                <p className="font-medium">{p.name}</p>
                                <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                                  <Star className="w-3 h-3 text-warning" /> {p.rating.toFixed(1)} ·{" "}
                                  {p.sessions} sess
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2">
                            <span className="font-bold text-primary">{p.score.toFixed(0)}</span>
                          </td>
                          <td className="py-3 px-2 text-success font-semibold">
                            ₹{Math.round(p.earnings + p.giftEarnings).toLocaleString()}
                          </td>
                          <td className="py-3 px-2 text-cyan-400 font-semibold text-xs">
                            {formatLoginTime(p.onlineMinutes)}
                          </td>
                          <td className="py-3 px-2 text-muted-foreground text-xs">
                            {formatLoginTime(p.minutes)}
                          </td>
                          <td className="py-3 px-2">
                            <button
                              className="text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded-lg font-bold"
                              onClick={() => setSelectedHost(p)}
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Clients */}
            <div className="glass-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <IndianRupee className="text-green-500 w-5 h-5" />
                <h2 className="font-bold text-lg">Top Clients</h2>
              </div>
              <p className="text-[11px] text-muted-foreground mb-3">
                Ranked by recharge (40%) + spend (35%) + sessions (25%)
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground text-left">
                      <th className="py-3 px-2">Rank</th>
                      <th className="py-3 px-2">Client</th>
                      <th className="py-3 px-2">Score</th>
                      <th className="py-3 px-2">Recharge</th>
                      <th className="py-3 px-2">Used</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientLeaderboard.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-muted-foreground">
                          No client activity in this range
                        </td>
                      </tr>
                    ) : (
                      clientLeaderboard.map((c, index) => (
                        <tr key={c.id} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-3 px-2 font-bold">#{index + 1}</td>
                          <td className="py-3 px-2">
                            <p className="font-medium">{c.name}</p>
                            <p className="text-[10px] text-muted-foreground">{c.sessions} sessions</p>
                          </td>
                          <td className="py-3 px-2 font-bold text-primary">{c.score.toFixed(0)}</td>
                          <td className="py-3 px-2 text-success font-semibold">
                            ₹{Math.round(c.recharge).toLocaleString()}
                          </td>
                          <td className="py-3 px-2 text-accent font-semibold">
                            ₹{Math.round(c.used).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {selectedHost && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-display font-bold">{selectedHost.name}</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Composite score {selectedHost.score.toFixed(1)} · Rank factors breakdown
                </p>
              </div>
              <button
                onClick={() => setSelectedHost(null)}
                className="text-sm px-3 py-1.5 rounded-lg bg-muted hover:bg-muted/80"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-muted/30 rounded-xl p-3 border border-border">
                <p className="text-[10px] uppercase text-muted-foreground font-bold">Earnings</p>
                <p className="font-bold text-success">₹{Math.round(selectedHost.earnings).toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">{selectedHost.factors.earningsScore.toFixed(0)}/100</p>
              </div>
              <div className="bg-muted/30 rounded-xl p-3 border border-border">
                <p className="text-[10px] uppercase text-muted-foreground font-bold">Online time</p>
                <p className="font-bold text-cyan-400">{formatLoginTime(selectedHost.onlineMinutes)}</p>
                <p className="text-[10px] text-muted-foreground">{selectedHost.factors.onlineScore.toFixed(0)}/100</p>
              </div>
              <div className="bg-muted/30 rounded-xl p-3 border border-border">
                <p className="text-[10px] uppercase text-muted-foreground font-bold">Talk time</p>
                <p className="font-bold">{formatLoginTime(selectedHost.minutes)}</p>
                <p className="text-[10px] text-muted-foreground">{selectedHost.factors.minutesScore.toFixed(0)}/100</p>
              </div>
              <div className="bg-muted/30 rounded-xl p-3 border border-border">
                <p className="text-[10px] uppercase text-muted-foreground font-bold">Sessions</p>
                <p className="font-bold">{selectedHost.sessions}</p>
                <p className="text-[10px] text-muted-foreground">{selectedHost.factors.sessionsScore.toFixed(0)}/100</p>
              </div>
              <div className="bg-muted/30 rounded-xl p-3 border border-border col-span-2">
                <p className="text-[10px] uppercase text-muted-foreground font-bold">Rating / Gifts</p>
                <p className="font-bold flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-warning" /> {selectedHost.rating.toFixed(1)}
                  <span className="text-muted-foreground font-normal">·</span>
                  ₹{Math.round(selectedHost.giftEarnings).toLocaleString()}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {selectedHost.factors.ratingScore.toFixed(0)} / {selectedHost.factors.giftsScore.toFixed(0)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <h3 className="font-bold text-sm">Day-wise activity</h3>
            </div>

            {selectedHost.daily.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">No day-wise activity found</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-left">
                    <th className="py-2">Date</th>
                    <th className="py-2">Online</th>
                    <th className="py-2">Talk</th>
                    <th className="py-2 text-right">Earn</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedHost.daily.map((a) => (
                    <tr key={a.date} className="border-b border-border/40">
                      <td className="py-2">{a.date}</td>
                      <td className="py-2 text-cyan-400">{formatLoginTime(a.onlineMinutes || 0)}</td>
                      <td className="py-2">{formatLoginTime(a.minutes)}</td>
                      <td className="py-2 text-right text-success font-medium">
                        ₹{Math.round(a.earnings).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default Leaderboard;
