const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

// Uploaded images are served by the API ("/api/media/file/..."). When the API
// runs on a different host than the website, point those paths at it.
export const mediaSrc = (url?: string) => (url && url.startsWith("/api/") ? `${API_URL}${url}` : url || "");

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
      credentials: "include",
      ...options,
    });
  } catch {
    throw new Error("Unable to connect to the resort server. Please make sure the backend is running with npm run server (or npm run dev:all).");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status}).`);
  return data as T;
}

function metaQuery(meta: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(meta)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  return query.toString();
}

// Images are sent as raw bytes (not JSON/base64) to keep uploads small.
async function sendImage(path: string, file: Blob): Promise<any> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      method: "POST",
      headers: { "Content-Type": file.type },
      credentials: "include",
      body: file,
    });
  } catch {
    throw new Error("Unable to connect to the resort server.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Upload failed (${response.status}).`);
  return data;
}

export const api = {
  health: () => request<{ ok: boolean }>("/health"),
  availability: (checkIn: string, checkOut: string) => request<{ unavailable: string[] }>(`/availability?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`),
  book: (payload: Record<string, string>) => request<{ message: string; bookingId: string }>("/bookings", { method: "POST", body: JSON.stringify(payload) }),
  subscribe: (email: string) => request<{ message: string; nextUrl: string }>("/subscribe", { method: "POST", body: JSON.stringify({ email }) }),
  contact: (payload: Record<string, string>) => request<{ message: string; messageId?: string; saved?: boolean; emailSent?: boolean }>("/contact", { method: "POST", body: JSON.stringify(payload) }),
  managerLogin: (email: string, password: string) => request<{ authenticated: boolean; email: string }>("/admin/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  managerLogout: () => request<{ authenticated: boolean }>("/admin/logout", { method: "POST" }),
  managerMe: () => request<{ authenticated: boolean; email: string }>("/admin/me"),
  managerDashboard: () => request<any>("/admin/dashboard"),
  deleteBooking: (id: string) => request<{ message: string }>(`/admin/bookings/${encodeURIComponent(id)}`, { method: "DELETE" }),
  deleteMessage: (id: string) => request<{ message: string }>(`/admin/messages/${encodeURIComponent(id)}`, { method: "DELETE" }),
  deleteSubscriber: (id: string) => request<{ message: string }>(`/admin/subscribers/${encodeURIComponent(id)}`, { method: "DELETE" }),
  forgotPassword: (email: string) => request<{ message: string }>("/admin/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  checkResetToken: (token: string) => request<{ valid: boolean; expiresAt: string | null }>(`/admin/reset-password/check?token=${encodeURIComponent(token)}`),
  resetPassword: (token: string, password: string) => request<{ message: string }>("/admin/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
  getRooms: () => request<any[]>("/rooms"),
  getRoom: (id: string) => request<any>(`/rooms/${encodeURIComponent(id)}`),
  siteImages: () => request<Record<string, { url: string; alt: string }>>("/site-images"),
  adminRooms: () => request<any[]>("/admin/rooms"),
  createRoom: (data: Record<string, any>) => request<any>("/admin/rooms", { method: "POST", body: JSON.stringify(data) }),
  updateRoom: (id: string, data: Record<string, any>) => request<any>(`/admin/rooms/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteRoom: (id: string, deletePhotos = false) =>
    request<{ message: string; room: any; removedPhotos: number }>(`/admin/rooms/${encodeURIComponent(id)}${deletePhotos ? "?deletePhotos=1" : ""}`, { method: "DELETE" }),
  mediaLibrary: () => request<any>("/admin/media"),
  uploadMedia: (file: Blob, meta: Record<string, string | number | undefined>) =>
    sendImage(`/admin/media/upload?${metaQuery(meta)}`, file),
  replaceMedia: (id: string, file: Blob, meta: Record<string, string | number | undefined> = {}) =>
    sendImage(`/admin/media/${encodeURIComponent(id)}/replace?${metaQuery(meta)}`, file),
  updateMedia: (id: string, data: Record<string, any>) =>
    request<any>(`/admin/media/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteMedia: (id: string, force = false) =>
    request<{ message: string; removedFromRooms: string[]; clearedSlot: string | null }>(`/admin/media/${encodeURIComponent(id)}${force ? "?force=1" : ""}`, { method: "DELETE" }),
  exportActivities: async (query: string) => {
    let response: Response;
    try {
      response = await fetch(`${API_URL}/api/admin/export?${query}`, { credentials: "include" });
    } catch {
      throw new Error("Unable to connect to the resort server.");
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || `Export failed (${response.status}).`);
    }
    return response.blob();
  },
};
