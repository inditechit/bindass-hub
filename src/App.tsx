// Location: src/App.tsx
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";

// Page Imports
import Dashboard from "./pages/Dashboard";
import Agents from "./pages/Agents";
import UsersPage from "./pages/UsersPage";
import Clients from "./pages/Clients";
import ChatLogs from "./pages/ChatLogs";
import MissedCalls from "./pages/MissedCalls";
import AudioVerification from "./pages/AudioVerification";
import Recharges from "./pages/Recharges";
import CommissionEngine from "./pages/CommissionEngine";
import SettingsPage from "./pages/SettingsPage";
import CoinManagement from "./pages/CoinManagement";
import Leaderboard from "./pages/Leaderboard";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";

// Auth Guard
import { ProtectedRoute } from "./hooks/ProtectedRoute";
import SupportTickets from "./pages/SuportTicket";
import Withdrawals from "./pages/Withdrawals";
import AgentWithdraw from "./pages/AgentWithdraw";
import Affiliates from "./pages/Affiliates";
import Banners from "./pages/Banners";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          {/* Public Route: Accessible by everyone */}
          <Route path="/login" element={<Login />} />

          {/* Protected Routes: Only accessible if logged in */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/agents" element={<Agents />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/logs" element={<ChatLogs />} />
            <Route path="/missed-calls" element={<MissedCalls />} />
            <Route path="/audio-verification" element={<AudioVerification />} />
            <Route path="/recharges" element={<Recharges />} />
            <Route path="/commission" element={<CommissionEngine />} />
            <Route path="/coins" element={<CoinManagement />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/support" element={<SupportTickets />} />
            <Route path="/withdrawals" element={<Withdrawals />} />
            <Route path="/my-withdraw" element={<AgentWithdraw />} />
            <Route path="/affiliates" element={<Affiliates />} />
            <Route path="/banners" element={<Banners />} />
          </Route>

          {/* Fallback Route: 404 Page */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;