import { z } from "zod";

export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🎉"] as const;

const id = z.coerce.number().int().positive();
const messageText = z.string().trim().min(1).max(2000);

// export const registerSchema = z.object({
//   username: z
//     .string()
//     .trim()
//     .min(3, "Username must be 3-20 characters")
//     .max(20, "Username must be 3-20 characters")
//     .regex(/^[a-zA-Z0-9_]+$/, "Username can only use letters, numbers and _"),
//   email: z.string().trim().toLowerCase().email("Enter a valid email"),
//   password: z
//     .string()
//     .min(6, "Password must be at least 6 characters")
//     .max(72, "Password must be at most 72 characters"), // bcrypt ignores anything longer
// });

// export const loginSchema = z.object({
//   email: z.string().trim().toLowerCase().email("Enter a valid email"),
//   password: z.string().min(1, "Password is required"),
// });

export const roomNameSchema = z.object({
  name: z.string().trim().min(2, "Room name must be 2-30 characters").max(30, "Room name must be 2-30 characters"),
});

export const sendMessageSchema = z.object({ roomId: id, text: messageText });
export const editMessageSchema = z.object({ messageId: id, text: messageText });
export const deleteMessageSchema = z.object({ messageId: id });
export const reactionSchema = z.object({ messageId: id, emoji: z.enum(REACTIONS) });

export function validate<T extends z.ZodType>(schema: T, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) return { data: result.data as z.infer<T>, error: null };
  return { data: null, error: result.error.issues[0]?.message ?? "Invalid input" };
}

// International format: + country code + number
const phone = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{9,14}$/, "Enter a valid mobile number with country code");

export const sendOtpSchema = z.object({ phone });

export const registerSchema = z.object({
  phone,
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
  username: z
    .string()
    .trim()
    .min(3, "Username must be 3-20 characters")
    .max(20, "Username must be 3-20 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only use letters, numbers and _"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(72, "Password must be at most 72 characters"),
});

export const loginSchema = z.object({
  phone,
  password: z.string().min(1, "Password is required"),
});