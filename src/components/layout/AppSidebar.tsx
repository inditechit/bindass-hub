import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMemo } from "react";
import {
  LayoutDashboard,
  Users,
  UserCog,
  MessageSquare,
  PhoneMissed,
  CreditCard,
  Mic,
  Settings,
  TrendingUp,
  Crown,
  LogOut,
  HelpCircle,
  IndianRupee,
  ArrowDownToLine,
  Percent,
  Gift,
  Image,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/" },
  { label: "Agents", icon: UserCog, path: "/agents" },
  { label: "Hosts", icon: Users, path: "/users" },
  { label: "Clients", icon: Crown, path: "/clients" },
  { label: "Chat & Call Logs", icon: MessageSquare, path: "/logs" },
  { label: "Miss Call History", icon: PhoneMissed, path: "/missed-calls" },
  { label: "Audio Verification", icon: Mic, path: "/audio-verification" },
  { label: "Recharge Tracking", icon: CreditCard, path: "/recharges" },
  { label: "Withdrawals", icon: ArrowDownToLine, path: "/withdrawals" },
  { label: "My Withdraw", icon: ArrowDownToLine, path: "/my-withdraw" },
  { label: "Referrals", icon: Gift, path: "/affiliates" },
  { label: "App Banners", icon: Image, path: "/banners" },
  { label: "Commission Split", icon: Percent, path: "/commission" },
  { label: "Support Tickets", icon: HelpCircle, path: "/support" },
  { label: "Leaderboard", icon: TrendingUp, path: "/leaderboard" },
  { label: "Coin Management", icon: IndianRupee, path: "/coins" },
  { label: "Settings", icon: Settings, path: "/settings" },
];

const AppSidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Retrieve and parse user data safely
  const { userType, userData } = useMemo(() => {
    try {
      const storedUser = localStorage.getItem("astro_user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        return { userType: parsed?.type || "admin", userData: parsed };
      }
    } catch (error) {
      console.error("Failed to parse astro_user from localStorage", error);
    }
    return { userType: "admin", userData: null };
  }, []);

  const handleLogout = () => {
    const refreshToken = localStorage.getItem("astro_refresh_token");
    const accessToken = localStorage.getItem("astro_admin_token");
    if (refreshToken) {
      fetch(
        `${(import.meta as any).env?.VITE_API_BASE || "https://astroapi.inditechit.com"}/api/auth/logout`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ refreshToken }),
        }
      ).catch(() => {});
    }
    localStorage.removeItem("astro_admin_token");
    localStorage.removeItem("astro_refresh_token");
    localStorage.removeItem("astro_user");
    navigate("/login");
  };

  // Filter nav items based on role
  const filteredNavItems = useMemo(() => {
    if (userType === "agent") {
      // Agents: dashboard, hosts, miss calls, and own withdraw
      const agentAllowedPaths = ["/", "/users", "/missed-calls", "/my-withdraw"];
      return navItems.filter((item) => agentAllowedPaths.includes(item.path));
    }
    // Admins manage the queue; hide agent self-service withdraw page
    return navItems.filter((item) => item.path !== "/my-withdraw");
  }, [userType]);

  // Extract user info for the profile card
  const userName = userData?.name || "Super Admin";
  const userEmail = userData?.email || "admin@bindass.chat";
  const userInitials = userName.substring(0, 2).toUpperCase();
  const panelTitle = userType === "agent" ? "Agent Panel" : "Super Admin Panel";

  return (
    <aside className="sidebar-gradient w-64 h-screen max-h-dvh border-r border-sidebar-border flex flex-col fixed left-0 top-0 z-30 overflow-hidden">
      <div className="p-6 border-b border-sidebar-border shrink-0">
        <h1 className="font-display text-xl font-bold gradient-text">Bindass Chat</h1>
        <p className="text-xs text-muted-foreground mt-1">{panelTitle}</p>
      </div>

      <nav className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto overscroll-contain scrollbar-thin">
        {filteredNavItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 shrink-0",
                isActive
                  ? "bg-primary/15 text-primary border border-primary/20"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer Section with Logout */}
      <div className="p-4 border-t border-sidebar-border space-y-3 shrink-0">
        {/* Profile Card */}
        <div className="glass-card p-3 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold overflow-hidden">
            {userData?.img_url ? (
              <img src={userData.img_url} alt={userName} className="w-full h-full object-cover" />
            ) : (
              userInitials
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-foreground truncate">{userName}</p>
            <p className="text-[10px] text-muted-foreground truncate">{userEmail}</p>
          </div>
        </div>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 rounded-lg transition-colors group"
        >
          <LogOut className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          Logout
        </button>
      </div>
    </aside>
  );
};

export default AppSidebar;