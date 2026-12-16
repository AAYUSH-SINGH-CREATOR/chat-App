import { PORT } from "./env";

const PRODUCTION_URL = "https://chatappseven.duckdns.org";
const LOCAL_URL = `http://localhost:${PORT}`;

const socketDescription = [
  "REST & Socket.IO API for the ChatApp backend.",
  "",
  "### Socket.IO Realtime Events",
  "- **Connect:** pass `{ auth: { token } }` in the Socket.IO handshake.",
  "- **Client → Server:**",
  "  - `send_message`: `{ roomId: number, text: string }`",
  "  - `edit_message`: `{ messageId: number, text: string }`",
  "  - `delete_message`: `{ messageId: number }`",
  "  - `toggle_reaction`: `{ messageId: number, emoji: '👍' | '❤️' | '😂' | '😮' | '😢' | '🎉' }`",
  "  - `typing`: `{ roomId: number, isTyping: boolean }`",
  "  - `mark_read`: `{ roomId: number }`",
  "- **Server → Client:**",
  "  - `online_users`: `number[]`",
  "  - `presence`: `{ userId: number, online: boolean }`",
  "  - `receive_message`: `Message`",
  "  - `message_updated`: `Message`",
  "  - `typing`: `{ roomId: number, userId: number, username: string, isTyping: boolean }`",
  "  - `room_added`: emitted when another user opens a new DM with you",
].join("\n");

export const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "ChatApp API",
    version: "1.0.0",
    description: socketDescription,
  },
  servers: [
    {
      url: PRODUCTION_URL,
      description: "Production server (DuckDNS)",
    },
    {
      url: LOCAL_URL,
      description: "Local development server",
    },
  ],
  tags: [
    { name: "Auth", description: "Registration, login, session, and avatar" },
    { name: "Users", description: "User directory" },
    { name: "Rooms", description: "Channels, public rooms, and direct messages" },
    { name: "Messages", description: "Room message history, search, and file uploads" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          error: { type: "string", example: "Invalid email or password" },
        },
        required: ["error"],
      },
      User: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          username: { type: "string", example: "aayush_01" },
          phone: {
            type: "string",
            pattern: "^\\+[1-9]\\d{9,14}$",
            example: "+919876543210",
          },
          avatarUrl: { type: "string", nullable: true, example: "/uploads/avatar.png" },
        },
        required: ["id", "username", "phone", "avatarUrl"],
      },
      UserSummary: {
        type: "object",
        properties: {
          id: { type: "integer", example: 2 },
          username: { type: "string", example: "rahul" },
          avatarUrl: { type: "string", nullable: true, example: null },
        },
        required: ["id", "username", "avatarUrl"],
      },
      AuthResponse: {
        type: "object",
        properties: {
          user: { $ref: "#/components/schemas/User" },
          token: { type: "string", example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." },
        },
        required: ["user", "token"],
      },
      Room: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "general" },
          isDirect: { type: "boolean", example: false },
          otherUserId: { type: "integer", nullable: true, example: null },
          unread: { type: "integer", example: 0 },
        },
        required: ["id", "name", "isDirect", "otherUserId", "unread"],
      },
      PublicRoom: {
        type: "object",
        properties: {
          id: { type: "integer", example: 3 },
          name: { type: "string", example: "random" },
          _count: {
            type: "object",
            properties: {
              members: { type: "integer", example: 5 },
            },
            required: ["members"],
          },
        },
        required: ["id", "name", "_count"],
      },
      Reaction: {
        type: "object",
        properties: {
          emoji: { type: "string", enum: ["👍", "❤️", "😂", "😮", "😢", "🎉"] },
          userId: { type: "integer", example: 1 },
        },
        required: ["emoji", "userId"],
      },
      Message: {
        type: "object",
        properties: {
          id: { type: "integer", example: 42 },
          text: { type: "string", example: "Hello everyone!" },
          createdAt: { type: "string", format: "date-time" },
          editedAt: { type: "string", format: "date-time", nullable: true },
          deletedAt: { type: "string", format: "date-time", nullable: true },
          userId: { type: "integer", example: 1 },
          roomId: { type: "integer", example: 1 },
          fileUrl: { type: "string", nullable: true, example: "/uploads/file.png" },
          fileName: { type: "string", nullable: true, example: "photo.png" },
          fileType: { type: "string", nullable: true, example: "image/png" },
          fileSize: { type: "integer", nullable: true, example: 12450 },
          user: { $ref: "#/components/schemas/UserSummary" },
          reactions: {
            type: "array",
            items: { $ref: "#/components/schemas/Reaction" },
          },
        },
        required: ["id", "text", "createdAt", "userId", "roomId", "user", "reactions"],
      },
      MessagesPage: {
        type: "object",
        properties: {
          messages: {
            type: "array",
            items: { $ref: "#/components/schemas/Message" },
          },
          hasMore: { type: "boolean", example: false },
        },
        required: ["messages", "hasMore"],
      },
    },
  },
  paths: {
    "/api/auth/send-otp": {
      post: {
        tags: ["Auth"],
        summary: "Send a 6-digit SMS OTP verification code to a mobile number",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["phone"],
                properties: {
                  phone: {
                    type: "string",
                    pattern: "^\\+[1-9]\\d{9,14}$",
                    example: "+919876543210",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "OTP sent successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { ok: { type: "boolean", example: true } },
                  required: ["ok"],
                },
              },
            },
          },
          "400": {
            description: "Invalid mobile number",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
          "409": {
            description: "This number is already registered",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
          "429": {
            description: "Cooldown active or too many OTP requests",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
          "502": {
            description: "SMS provider failed to send code",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
        },
      },
    },
    "/api/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Verify SMS OTP and register a new user",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["phone", "code", "username", "password"],
                properties: {
                  phone: {
                    type: "string",
                    pattern: "^\\+[1-9]\\d{9,14}$",
                    example: "+919876543210",
                  },
                  code: {
                    type: "string",
                    pattern: "^\\d{6}$",
                    example: "123456",
                  },
                  username: {
                    type: "string",
                    minLength: 3,
                    maxLength: 20,
                    pattern: "^[a-zA-Z0-9_]+$",
                    example: "aayush_01",
                  },
                  password: { type: "string", minLength: 6, maxLength: 72, example: "secret123" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "User registered and auto-joined to #general",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } },
            },
          },
          "400": {
            description: "Validation error, expired code, or incorrect code",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
          "409": {
            description: "Username or phone number already registered",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
          "429": {
            description: "Too many wrong attempts or rate-limited",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in with mobile number and password",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["phone", "password"],
                properties: {
                  phone: {
                    type: "string",
                    pattern: "^\\+[1-9]\\d{9,14}$",
                    example: "+919876543210",
                  },
                  password: { type: "string", example: "secret123" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Authenticated user and JWT token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } },
            },
          },
          "400": {
            description: "Validation error",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
          "401": {
            description: "Invalid phone number or password",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
            },
          },
        },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get the currently authenticated user",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Current user profile",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { user: { $ref: "#/components/schemas/User" } },
                  required: ["user"],
                },
              },
            },
          },
          "401": { description: "Missing or invalid token" },
          "404": { description: "User not found" },
        },
      },
    },
    "/api/auth/avatar": {
      post: {
        tags: ["Auth"],
        summary: "Upload or update profile avatar (JPEG, PNG, WebP up to 2 MB)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["avatar"],
                properties: {
                  avatar: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated user with avatarUrl",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { user: { $ref: "#/components/schemas/User" } },
                  required: ["user"],
                },
              },
            },
          },
          "400": { description: "No image uploaded or invalid file" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/users": {
      get: {
        tags: ["Users"],
        summary: "List all other registered users",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Array of users",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/UserSummary" },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/rooms": {
      get: {
        tags: ["Rooms"],
        summary: "List channels and DMs the current user belongs to",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Array of joined rooms with unread counts",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Room" },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
      post: {
        tags: ["Rooms"],
        summary: "Create a new public channel",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: {
                  name: { type: "string", minLength: 2, maxLength: 30, example: "random" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Created room",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Room" } } },
          },
          "400": { description: "Invalid room name" },
          "409": { description: "Room name already taken" },
        },
      },
    },
    "/api/rooms/public": {
      get: {
        tags: ["Rooms"],
        summary: "List public channels the current user has not joined yet",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Array of joinable public rooms",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/PublicRoom" },
                },
              },
            },
          },
        },
      },
    },
    "/api/rooms/direct": {
      post: {
        tags: ["Rooms"],
        summary: "Open or create a 1-on-1 direct message room with another user",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["userId"],
                properties: {
                  userId: { type: "integer", example: 2 },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Direct message room",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Room" } } },
          },
          "400": { description: "Invalid user" },
          "404": { description: "User not found" },
        },
      },
    },
    "/api/rooms/{id}/join": {
      post: {
        tags: ["Rooms"],
        summary: "Join a public channel by ID",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "Joined room",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Room" } } },
          },
          "404": { description: "Room not found" },
        },
      },
    },
    "/api/rooms/{id}/messages": {
      get: {
        tags: ["Messages"],
        summary: "Get paginated messages for a room (cursor-based via ?before=<messageId>)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
          {
            name: "before",
            in: "query",
            required: false,
            description: "Fetch messages older than this message ID",
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "Paginated messages",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/MessagesPage" } },
            },
          },
          "403": { description: "Not a member of this room" },
        },
      },
    },
    "/api/rooms/{id}/search": {
      get: {
        tags: ["Messages"],
        summary: "Search non-deleted messages in a room",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
          {
            name: "q",
            in: "query",
            required: true,
            description: "Search query (minimum 2 characters)",
            schema: { type: "string", minLength: 2 },
          },
        ],
        responses: {
          "200": {
            description: "Matching messages (newest first, max 30)",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Message" },
                },
              },
            },
          },
          "403": { description: "Not a member of this room" },
        },
      },
    },
    "/api/rooms/{id}/upload": {
      post: {
        tags: ["Messages"],
        summary: "Upload a file attachment to a room (JPG, PNG, GIF, WebP, PDF, TXT up to 5 MB)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["file"],
                properties: {
                  file: { type: "string", format: "binary" },
                  text: { type: "string", maxLength: 2000, description: "Optional caption" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "File uploaded and broadcast via Socket.IO receive_message",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { ok: { type: "boolean", example: true } },
                  required: ["ok"],
                },
              },
            },
          },
          "400": { description: "No file uploaded or disallowed file type/size" },
          "403": { description: "Not a member of this room" },
        },
      },
    },
  },
};
