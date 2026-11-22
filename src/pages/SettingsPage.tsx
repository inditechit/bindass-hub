import { useEffect, useState } from "react";
import {
  Settings,
  Smartphone,
  LogOut,
  Loader2,
  Save,
  Bell,
  ShieldAlert,
} from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiGet, apiSend } from "@/lib/api";
import { toast } from "sonner";

interface AppVersionSettings {
  latest_version_code: number;
  latest_version_name: string;
  min_version_code: number;
  force_update: number | boolean;
  play_store_url: string;
  update_title: string;
  update_message: string;
}

const defaultForm: AppVersionSettings = {
  latest_version_code: 37,
  latest_version_name: "3.0.37",
  min_version_code: 1,
  force_update: false,
  play_store_url:
    "https://play.google.com/store/apps/details?id=com.app.bindasschats",
  update_title: "Update available",
  update_message:
    "A new version of Bindass Chat is available. Please update to continue.",
};

const SettingsPage = () => {
  const [form, setForm] = useState<AppVersionSettings>(defaultForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notifyUsers, setNotifyUsers] = useState(true);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const json = await apiGet<{ status: number; data?: AppVersionSettings }>(
        "/app/version"
      );
      if (json.status === 200 && json.data) {
        setForm({
          ...defaultForm,
          ...json.data,
          force_update: !!Number(json.data.force_update),
        });
      }
    } catch (e) {
      console.error(e);
      toast.error("Failed to load app settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveVersion = async () => {
    setSaving(true);
    try {
      const json = await apiSend<{ status: number; message?: string }>(
        "/app/version",
        "PUT",
        {
          ...form,
          force_update: form.force_update ? 1 : 0,
          latest_version_code: Number(form.latest_version_code),
          min_version_code: Number(form.min_version_code),
          notify_users: notifyUsers,
        }
      );
      if (json.status === 200) {
        toast.success(
          notifyUsers
            ? "Version saved and users notified"
            : "App version settings saved"
        );
        load();
      } else {
        toast.error(json.message || "Save failed");
      }
    } catch (e) {
      console.error(e);
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  };

  const forceLogoutAllUsers = async () => {
    if (
      !window.confirm(
        "Force logout ALL client users? They will need to sign in again."
      )
    ) {
      return;
    }
    setLoggingOutAll(true);
    try {
      const json = await apiSend<{
        status: number;
        message?: string;
        data?: { count?: number };
      }>("/app/force-logout-all", "POST", { scope: "user" });
      if (json.status === 200) {
        toast.success(json.message || `Logged out ${json.data?.count ?? 0} users`);
      } else {
        toast.error(json.message || "Force logout failed");
      }
    } catch (e) {
      console.error(e);
      toast.error("Force logout failed");
    } finally {
      setLoggingOutAll(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-10 text-center animate-pulse">Loading settings...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">Settings</h1>
          <p className="text-sm text-muted-foreground mt-1">
            App version prompts and session control
          </p>
        </div>

        {/* App version */}
        <div className="glass-card p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-lg">App version & updates</h2>
              <p className="text-xs text-muted-foreground">
                When users open an older build they will see an update prompt.
                Set min version to block outdated apps.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="text-muted-foreground">Latest version code</span>
              <input
                type="number"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                value={form.latest_version_code}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    latest_version_code: Number(e.target.value),
                  }))
                }
              />
              <span className="text-[10px] text-muted-foreground">
                Must match Android versionCode (currently shipping 37)
              </span>
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="text-muted-foreground">Latest version name</span>
              <input
                type="text"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                value={form.latest_version_name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, latest_version_name: e.target.value }))
                }
              />
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="text-muted-foreground">Minimum version code</span>
              <input
                type="number"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                value={form.min_version_code}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    min_version_code: Number(e.target.value),
                  }))
                }
              />
              <span className="text-[10px] text-muted-foreground">
                Users below this cannot dismiss the update (force update)
              </span>
            </label>

            <label className="space-y-1.5 text-sm">
              <span className="text-muted-foreground">Play Store URL</span>
              <input
                type="url"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                value={form.play_store_url || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, play_store_url: e.target.value }))
                }
              />
            </label>

            <label className="space-y-1.5 text-sm md:col-span-2">
              <span className="text-muted-foreground">Update title</span>
              <input
                type="text"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                value={form.update_title || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, update_title: e.target.value }))
                }
              />
            </label>

            <label className="space-y-1.5 text-sm md:col-span-2">
              <span className="text-muted-foreground">Update message</span>
              <textarea
                rows={3}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:border-primary resize-none"
                value={form.update_message || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, update_message: e.target.value }))
                }
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={!!form.force_update}
                onChange={(e) =>
                  setForm((f) => ({ ...f, force_update: e.target.checked }))
                }
                className="rounded border-border"
              />
              <ShieldAlert className="w-4 h-4 text-amber-500" />
              Force update for everyone below latest
            </label>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={notifyUsers}
                onChange={(e) => setNotifyUsers(e.target.checked)}
                className="rounded border-border"
              />
              <Bell className="w-4 h-4 text-primary" />
              Notify users (push + live socket)
            </label>

            <button
              onClick={saveVersion}
              disabled={saving}
              className="sm:ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save version settings
            </button>
          </div>
        </div>

        {/* Force logout all */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-destructive/10 text-destructive">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-lg">Force logout</h2>
              <p className="text-xs text-muted-foreground">
                Sign out every client at once. Use single-user logout from the
                Clients page for one person.
              </p>
            </div>
          </div>

          <button
            onClick={forceLogoutAllUsers}
            disabled={loggingOutAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-destructive/40 text-destructive text-sm font-medium hover:bg-destructive/10 disabled:opacity-50"
          >
            {loggingOutAll ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            Force logout all clients
          </button>
        </div>

        <div className="glass-card p-4 flex items-start gap-3 text-sm text-muted-foreground">
          <Settings className="w-4 h-4 mt-0.5 shrink-0" />
          <p>
            After uploading a new Play Store build, bump{" "}
            <strong className="text-foreground">latest version code</strong>{" "}
            here and enable notify so existing users get the update prompt.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default SettingsPage;
