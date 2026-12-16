export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🎉"] as const;
export type ReactionEmoji = (typeof REACTIONS)[number];

export interface User {
  id: number;
  username: string;
  phone: string;
  avatarUrl: string | null;
}

export interface DirectoryUser {
  id: number;
  username: string;
  avatarUrl: string | null;
}

export interface MessageUser {
  id: number;
  username: string;
  avatarUrl: string | null;
}

export interface MessageReaction {
  emoji: string;
  userId: number;
}

export interface Message {
  id: number;
  text: string;
  userId: number;
  roomId: number;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  fileUrl: string | null;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  user: MessageUser;
  reactions: MessageReaction[];
}

export interface MessagesPage {
  messages: Message[];
  hasMore: boolean;
}

export interface Room {
  id: number;
  name: string;
  isDirect: boolean;
  otherUserId: number | null;
  unread: number;
}

export interface PublicRoom {
  id: number;
  name: string;
  _count: {
    members: number;
  };
}

export interface AuthResponse {
  user: User;
  token: string;
}
