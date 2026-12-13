export interface User {
  id: number;
  username: string;
  email: string;
}

export interface MessageUser {
  id: number;
  username: string;
}

export interface Message {
  id: number;
  text: string;
  userId: number;
  createdAt: string;
  user: MessageUser;
}

export interface AuthResponse {
  user: User;
  token: string;
}
