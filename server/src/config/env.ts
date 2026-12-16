import dotenv from "dotenv"

dotenv.config();

export const PORT = Number(process.env.PORT) || 4000;
export const CLIENT_URLS = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);
export const DATABASE_URL = process.env.DATABASE_URL;
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error("JWT_SECRET is missing in .env");
export const SMS_PROVIDER = process.env.SMS_PROVIDER || "console";
export const TEXTBEE_API_KEY = process.env.TEXTBEE_API_KEY || "";
export const TEXTBEE_DEVICE_ID = process.env.TEXTBEE_DEVICE_ID || "";

if (SMS_PROVIDER === "textbee" && (!TEXTBEE_API_KEY || !TEXTBEE_DEVICE_ID)) {
  throw new Error("TEXTBEE_API_KEY and TEXTBEE_DEVICE_ID are required in .env");
}
export const JWT_SECRET: string = secret;

