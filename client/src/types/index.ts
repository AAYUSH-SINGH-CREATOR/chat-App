export interface User {
  id: number;
  username: string;
  email: string;
}

export interface DirectoryUser {
  id: number;
  username: string;
}

export interface MessageUser {
  id: number;
  username: string;
}

export interface Message {
  id: number;
  text: string;
  userId: number;
  roomId: number;
  createdAt: string;
  user: MessageUser;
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
