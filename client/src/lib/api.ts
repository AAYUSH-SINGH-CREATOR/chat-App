import type {
  AuthResponse,
  DirectoryUser,
  Message,
  MessagesPage,
  PublicRoom,
  Room,
  User,
} from "../types";

const PROD_URL = "https://chatappseven.duckdns.org";
const LOCAL_URL = "http://localhost:3000";

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

export const API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, "") ||
  (import.meta.env.DEV || isLocalhost ? LOCAL_URL : PROD_URL);

export function resolveAssetUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}

export function sendOtp(phone: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>("/api/auth/send-otp", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}

export function registerUser(payload: {
  phone: string;
  code: string;
  username: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: {
  phone: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchCurrentUser(token: string): Promise<{ user: User }> {
  return request<{ user: User }>("/api/auth/me", { method: "GET" }, token);
}

export function uploadAvatar(
  token: string,
  file: File
): Promise<{ user: User }> {
  const formData = new FormData();
  formData.append("avatar", file);
  return request<{ user: User }>(
    "/api/auth/avatar",
    {
      method: "POST",
      body: formData,
    },
    token
  );
}

export function fetchUsers(token: string): Promise<DirectoryUser[]> {
  return request<DirectoryUser[]>("/api/users", { method: "GET" }, token);
}

export function fetchMyRooms(token: string): Promise<Room[]> {
  return request<Room[]>("/api/rooms", { method: "GET" }, token);
}

export function createRoom(token: string, name: string): Promise<Room> {
  return request<Room>(
    "/api/rooms",
    {
      method: "POST",
      body: JSON.stringify({ name }),
    },
    token
  );
}

export function fetchPublicRooms(token: string): Promise<PublicRoom[]> {
  return request<PublicRoom[]>("/api/rooms/public", { method: "GET" }, token);
}

export function joinRoom(token: string, roomId: number): Promise<Room> {
  return request<Room>(`/api/rooms/${roomId}/join`, { method: "POST" }, token);
}

export function openDirectRoom(token: string, userId: number): Promise<Room> {
  return request<Room>(
    "/api/rooms/direct",
    {
      method: "POST",
      body: JSON.stringify({ userId }),
    },
    token
  );
}

export function fetchRoomMessages(
  token: string,
  roomId: number,
  before?: number
): Promise<MessagesPage> {
  const query = before ? `?before=${before}` : "";
  return request<MessagesPage>(
    `/api/rooms/${roomId}/messages${query}`,
    { method: "GET" },
    token
  );
}

export function searchRoomMessages(
  token: string,
  roomId: number,
  q: string
): Promise<Message[]> {
  return request<Message[]>(
    `/api/rooms/${roomId}/search?q=${encodeURIComponent(q)}`,
    { method: "GET" },
    token
  );
}

export function uploadRoomFile(
  token: string,
  roomId: number,
  file: File,
  text?: string
): Promise<{ ok: boolean }> {
  const formData = new FormData();
  formData.append("file", file);
  if (text?.trim()) {
    formData.append("text", text.trim());
  }
  return request<{ ok: boolean }>(
    `/api/rooms/${roomId}/upload`,
    {
      method: "POST",
      body: formData,
    },
    token
  );
}
