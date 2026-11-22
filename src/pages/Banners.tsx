import { useEffect, useMemo, useState } from "react";
import { Image, Plus, Trash2, Upload } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { API_BASE, apiFetch, apiGet, apiSend } from "@/lib/api";

type Banner = {
  id: number;
  img_url: string;
  page_url?: string;
  page_name: string;
  status?: string | number;
};

const PAGE_OPTIONS = [
  { value: "home_chat", label: "Home — Chat tab carousel" },
  { value: "home_call", label: "Home — Call/Live tab carousel" },
  { value: "about", label: "About Us banner" },
  { value: "support", label: "Support / Help banner" },
  { value: "affiliate", label: "Affiliate hero banner" },
];

const resolveImage = (url: string) => {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  return `${API_BASE}${url.startsWith("/") ? url : `/${url}`}`;
};

const BannersPage = () => {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    page_name: "home_chat",
    img_url: "",
    page_url: "",
    status: "1",
  });

  const loadBanners = async () => {
    setLoading(true);
    try {
      const json = await apiGet<{ status: number; data: Banner[] }>("/get_banners");
      if (json.status === 200) {
        setBanners(json.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const grouped = useMemo(() => {
    const map: Record<string, Banner[]> = {};
    for (const b of banners) {
      const key = b.page_name || "unknown";
      if (!map[key]) map[key] = [];
      map[key].push(b);
    }
    return map;
  }, [banners]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("image", file);
      const res = await apiFetch("/upload/upload-image-webp", {
        method: "POST",
        body,
      });
      const json = await res.json();
      if (json.status === 200 && json.url) {
        setForm((p) => ({ ...p, img_url: json.url }));
      } else {
        alert(json.message || "Upload failed");
      }
    } catch {
      alert("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.img_url) {
      alert("Upload a banner image first");
      return;
    }
    const json = await apiSend("/create_banners", "POST", form);
    if (json.status === 200) {
      setForm({ page_name: form.page_name, img_url: "", page_url: "", status: "1" });
      await loadBanners();
    } else {
      alert(json.message || "Could not create banner");
    }
  };

  const toggleStatus = async (banner: Banner) => {
    const next = String(banner.status) === "1" ? "0" : "1";
    await apiSend(`/update_banners/${banner.id}`, "PUT", { status: next });
    await loadBanners();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this banner?")) return;
    await apiSend(`/delete_banners/${id}`, "DELETE");
    await loadBanners();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">App Banners</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage carousel and hero banners shown in the mobile app.
          </p>
        </div>

        <div className="glass-card p-6 max-w-2xl">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add banner
          </h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase">Screen</label>
              <select
                value={form.page_name}
                onChange={(e) => setForm((p) => ({ ...p, page_name: e.target.value }))}
                className="w-full mt-1 p-2.5 bg-background border border-border rounded-lg text-sm"
              >
                {PAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase">Banner image</label>
              <div className="mt-1 flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border cursor-pointer text-sm hover:bg-muted/40">
                  <Upload className="w-4 h-4" />
                  {uploading ? "Uploading..." : "Upload image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleUpload(file);
                    }}
                  />
                </label>
                {form.img_url && (
                  <img src={resolveImage(form.img_url)} alt="Preview" className="h-14 rounded-md object-cover border" />
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase">Link URL (optional)</label>
              <input
                type="url"
                value={form.page_url}
                onChange={(e) => setForm((p) => ({ ...p, page_url: e.target.value }))}
                className="w-full mt-1 p-2.5 bg-background border border-border rounded-lg text-sm"
                placeholder="https://..."
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium"
            >
              Save banner
            </button>
          </form>
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading banners...</p>
        ) : (
          PAGE_OPTIONS.map((page) => (
            <div key={page.value} className="glass-card p-5">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Image className="w-4 h-4" /> {page.label}
              </h3>
              {(grouped[page.value] || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No banners yet — app uses default images.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(grouped[page.value] || []).map((banner) => (
                    <div key={banner.id} className="border border-border rounded-xl overflow-hidden">
                      <img
                        src={resolveImage(banner.img_url)}
                        alt={`Banner ${banner.id}`}
                        className="w-full h-28 object-cover"
                      />
                      <div className="p-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleStatus(banner)}
                          className={`text-xs px-2 py-1 rounded-full ${
                            String(banner.status) === "1"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {String(banner.status) === "1" ? "Active" : "Hidden"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(banner.id)}
                          className="text-destructive hover:bg-destructive/10 p-2 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </DashboardLayout>
  );
};

export default BannersPage;
