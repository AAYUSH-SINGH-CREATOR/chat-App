import dotenv from "dotenv"

dotenv.config();

export const PORT = Number(process.env.PORT) || 4000;
export const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
export const DATABASE_URL = process.env.DATABASE_URL;
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error("JWT_SECRET is missing in .env");
export const JWT_SECRET: string = secret;