import "dotenv/config";
import { z } from "zod";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    CLIENT_URL: z.string().default("http://localhost:5173"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    REDIS_URL: z.string().optional(),
    SMS_PROVIDER: z.enum(["console", "textbee"]).default("console"),
    TEXTBEE_API_KEY: z.string().default(""),
    TEXTBEE_DEVICE_ID: z.string().default(""),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  })
  .refine(
    (v) =>
      v.SMS_PROVIDER !== "textbee" ||
      (v.TEXTBEE_API_KEY.length > 0 && v.TEXTBEE_DEVICE_ID.length > 0),
    {
      message:
        "TEXTBEE_API_KEY and TEXTBEE_DEVICE_ID are required when SMS_PROVIDER=textbee",
      path: ["TEXTBEE_API_KEY"],
    }
  );

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment variables:");
  for (const issue of parsed.error.issues) {
    console.error(` - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;

export const {
  PORT,
  JWT_SECRET,
  SMS_PROVIDER,
  TEXTBEE_API_KEY,
  TEXTBEE_DEVICE_ID,
} = env;
export const CLIENT_ORIGINS = env.CLIENT_URL.split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);