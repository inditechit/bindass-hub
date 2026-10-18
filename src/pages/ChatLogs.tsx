import { MessageSquare, Phone, Video, Eye, Search, Loader2 } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiGet } from "@/lib/api";

interface SessionMessage {
  id: number;
  from_user_id: number;
  to_user_id: number;
  msg: string;
  created_at: string;
}

interface ChatSession {
  chatSession: {
    id: number;
    user_id: string | number;
    astrologer_id: number;
    status: string;
    created_at: string;
    start_time: string;
    end_time: string;
    session_type?: string;
    amount_spent?: number;
    user_name?: string | null;
    host_name?: string | null;
  };
  astrologer: {
    id: number;
    name?: string;
    displayname?: string;
    rating?: string;
  };
  user?: {
    id: number;
    name?: string | null;
  };
}

const BILLABLE = new Set(["chat", "call", "video"]);

const sessionTypeOf = (s: ChatSession) =>
  String(s.chatSession.session_type || "chat").toLowerCase();

const isChatSession = (s: ChatSession) => sessionTypeOf(s) === "chat";

const TypeBadge = ({ type }: { type: string }) => {
  const t = type.toLowerCase();
  if (t === "call") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-500">
        <Phone className="w-3 h-3" /> Call
      </span>
    );
  }
  if (t === "video" || t === "vcall") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-violet-500/15 text-violet-400">
        <Video className="w-3 h-3" /> Video
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-sky-500/15 text-sky-400">
      <MessageSquare className="w-3 h-3" /> Chat
    </span>
  );
};

const ChatLogs = () => {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedLog, setSelectedLog] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const [sessJson, usersJson, hostsJson, txJson] = await Promise.all([
          apiGet<{ status: number; data?: ChatSession[] }>("/get_chat_session"),
          apiGet<{ status: number; data?: any[] }>("/get_users"),
          apiGet<{ status: number; data?: any[] }>("/get_astrologer"),
          apiGet<{ status: number; data?: any[] }>("/get_transaction"),
        ]);

        const userMap = new Map<string, string>();
        for (const u of usersJson.data || []) {
          if (u?.id != null) userMap.set(String(u.id), u.name || `User ${u.id}`);
        }

        const hostMap = new Map<string, { name: string; rating?: string }>();
        for (const h of hostsJson.data || []) {
          if (h?.id == null) continue;
          hostMap.set(String(h.id), {
            name: h.displayname || h.astrologer_name || `Host ${h.id}`,
            rating: h.rating != null ? String(h.rating) : undefined,
          });
        }

        // Aggregate spend + type per session from transactions
        const txBySession = new Map<string, { amount: number; type: string }>();
        for (const t of txJson.data || []) {
          if (!BILLABLE.has(String(t.transaction_type || "").toLowerCase())) continue;
          const sid = String(t.session_id ?? "");
          if (!sid || sid === "null" || sid === "undefined") continue;
          const prev = txBySession.get(sid) || { amount: 0, type: String(t.transaction_type).toLowerCase() };
          prev.amount += Number(t.amount) || 0;
          // Prefer call/video over chat if mixed
          const tt = String(t.transaction_type).toLowerCase();
          if (tt === "call" || tt === "video") prev.type = tt;
          else if (prev.type === "chat") prev.type = tt;
          txBySession.set(sid, prev);
        }

        const raw = Array.isArray(sessJson.data) ? sessJson.data : [];
        const enriched = raw.map((s) => {
          const sid = String(s.chatSession.id);
          const tx = txBySession.get(sid);
          const uid = String(s.chatSession.user_id);
          const hid = String(s.chatSession.astrologer_id);
          const host = hostMap.get(hid);

          const user_name =
            s.chatSession.user_name || s.user?.name || userMap.get(uid) || null;
          const host_name =
            s.chatSession.host_name ||
            s.astrologer?.displayname ||
            s.astrologer?.name ||
            host?.name ||
            null;
          const amount_spent =
            s.chatSession.amount_spent != null
              ? Number(s.chatSession.amount_spent)
              : tx?.amount ?? 0;
          const session_type =
            s.chatSession.session_type || tx?.type || "chat";

          return {
            ...s,
            chatSession: {
              ...s.chatSession,
              user_name,
              host_name,
              amount_spent,
              session_type,
            },
            user: { id: Number(s.chatSession.user_id), name: user_name },
            astrologer: {
              id: s.astrologer?.id || s.chatSession.astrologer_id,
              name: host_name || undefined,
              displayname: host_name || undefined,
              rating: s.astrologer?.rating || host?.rating,
            },
          } as ChatSession;
        });

        setSessions(enriched);
      } catch (err) {
        console.error("Failed to fetch sessions", err);
        setSessions([]);
      } finally {
        setLoading(false);
      }
    };
    fetchSessions();
  }, []);

  const viewDetails = async (session: ChatSession) => {
    if (!isChatSession(session)) return;
    setSelectedLog(session);
    setLoadingMessages(true);
    setMessages([]);
    try {
      const json = await apiGet<{ status: number; data?: SessionMessage[] }>(
        `/get_session_message/${session.chatSession.id}`
      );
      if (json.status === 200) setMessages(json.data || []);
    } catch (err) {
      console.error("Failed to fetch messages", err);
    } finally {
      setLoadingMessages(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      const userName = (s.chatSession.user_name || s.user?.name || "").toLowerCase();
      const hostName = (
        s.chatSession.host_name ||
        s.astrologer?.displayname ||
        s.astrologer?.name ||
        ""
      ).toLowerCase();
      const type = sessionTypeOf(s);
      return (
        userName.includes(q) ||
        hostName.includes(q) ||
        type.includes(q) ||
        String(s.chatSession.user_id).includes(q) ||
        String(s.chatSession.astrologer_id).includes(q) ||
        String(s.chatSession.id).includes(q)
      );
    });
  }, [sessions, search]);

  const userLabel = (s: ChatSession) =>
    s.chatSession.user_name || s.user?.name || `User ${s.chatSession.user_id}`;

  const hostLabel = (s: ChatSession) =>
    s.chatSession.host_name ||
    s.astrologer?.displayname ||
    s.astrologer?.name ||
    `Host ${s.chatSession.astrologer_id}`;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-display font-bold">Live Session Logs</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Chat, call &amp; video sessions with spend — chat history only for chats
            </p>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search name, type, or ID…"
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
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-left">
                    <th className="py-3 px-2 font-medium">Session</th>
                    <th className="py-3 px-2 font-medium">Type</th>
                    <th className="py-3 px-2 font-medium">User</th>
                    <th className="py-3 px-2 font-medium">Host</th>
                    <th className="py-3 px-2 font-medium">Amount spent</th>
                    <th className="py-3 px-2 font-medium">Status</th>
                    <th className="py-3 px-2 font-medium">Date</th>
                    <th className="py-3 px-2 text-center font-medium">Chat history</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        No sessions found
                      </td>
                    </tr>
                  ) : (
                    filtered.map((s) => {
                      const type = sessionTypeOf(s);
                      const chat = isChatSession(s);
                      const amount = Number(s.chatSession.amount_spent) || 0;
                      return (
                        <tr
                          key={s.chatSession.id}
                          className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                        >
                          <td className="py-3 px-2 font-mono text-xs font-bold">
                            #{s.chatSession.id}
                          </td>
                          <td className="py-3 px-2">
                            <TypeBadge type={type} />
                          </td>
                          <td className="py-3 px-2">
                            <p className="font-medium">{userLabel(s)}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              ID {s.chatSession.user_id}
                            </p>
                          </td>
                          <td className="py-3 px-2">
                            <p className="font-medium">{hostLabel(s)}</p>
                            <p className="text-[10px] text-muted-foreground">
                              ⭐ {s.astrologer?.rating || "—"}
                            </p>
                          </td>
                          <td className="py-3 px-2 font-bold text-accent">
                            ₹{amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                s.chatSession.status === "In Progress"
                                  ? "bg-green-500/20 text-green-500"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {s.chatSession.status}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-muted-foreground text-xs">
                            {s.chatSession.created_at
                              ? new Date(s.chatSession.created_at).toLocaleString()
                              : "—"}
                          </td>
                          <td className="py-3 px-2 text-center">
                            {chat ? (
                              <button
                                onClick={() => viewDetails(s)}
                                className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors"
                                title="View chat history"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            ) : (
                              <span className="text-[10px] text-muted-foreground" title="No chat history for calls">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="bg-card border-border max-w-lg shadow-2xl">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-info" />
              Chat History #{selectedLog?.chatSession.id}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted/30 p-3 rounded-xl border border-border">
                <p className="text-[10px] uppercase font-bold text-muted-foreground">User</p>
                <p className="font-medium">{selectedLog ? userLabel(selectedLog) : "—"}</p>
              </div>
              <div className="bg-muted/30 p-3 rounded-xl border border-border">
                <p className="text-[10px] uppercase font-bold text-muted-foreground">Host</p>
                <p className="font-medium">{selectedLog ? hostLabel(selectedLog) : "—"}</p>
              </div>
              <div className="bg-muted/30 p-3 rounded-xl border border-border col-span-2">
                <p className="text-[10px] uppercase font-bold text-muted-foreground">Amount spent</p>
                <p className="font-bold text-accent">
                  ₹
                  {Number(selectedLog?.chatSession.amount_spent || 0).toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>
            </div>

            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-border">
              <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
                Conversation
              </p>

              {loadingMessages ? (
                <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                  <Loader2 className="animate-spin mb-2" />
                  <p className="text-xs">Loading messages...</p>
                </div>
              ) : messages.length > 0 ? (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-2xl max-w-[85%] text-sm ${
                      m.from_user_id.toString() === selectedLog?.chatSession.user_id?.toString()
                        ? "bg-primary/10 border border-primary/20 mr-auto"
                        : "bg-muted border border-border ml-auto"
                    }`}
                  >
                    <p className="text-foreground">{m.msg}</p>
                    <p className="text-[9px] text-muted-foreground mt-1">
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 bg-muted/20 rounded-2xl border border-dashed border-border">
                  <p className="text-sm text-muted-foreground">No messages found for this session.</p>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default ChatLogs;
