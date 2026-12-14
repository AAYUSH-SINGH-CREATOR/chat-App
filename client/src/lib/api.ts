import type {
  AuthResponse,
  DirectoryUser,
  Message,
  PublicRoom,
  Room,
  User,
} from "../types";

export const API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, "") || "http://localhost:3000";

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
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

export function registerUser(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: {
  email: string;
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
  roomId: number
): Promise<Message[]> {
  return request<Message[]>(
    `/api/rooms/${roomId}/messages`,
    { method: "GET" },
    token
  );
}
