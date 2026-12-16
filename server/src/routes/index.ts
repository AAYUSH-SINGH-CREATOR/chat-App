import { Router, Response, RequestHandler } from "express";
import { register, login, me, updateAvatar, sendOtp} from "../controllers/auth.controller";
import {
  listUsers,
  getMyRooms,
  createRoom,
  getPublicRooms,
  joinRoom,
  openDirect,
  getRoomMessages,
  searchRoom,
} from "../controllers/room.controller";
import { requireAuth, AuthRequest } from "../middleware/auth.middleware";
import { fileUpload, avatarUpload } from "../config/upload";
import { uploadFile, requireMember } from "../controllers/room.controller";
import { rateLimit } from "express-rate-limit";

const router = Router();

const safe =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req as AuthRequest, res).catch(next);
  };

router.get("/", (_req, res) => {
  res.send("<h1>Hello, welcome to home</h1>");
});
const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10, // 10 code requests per IP per hour
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30, 
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Try again later." },
});
router.post("/api/auth/register", register);
router.post("/api/auth/login", login);
router.get("/api/auth/me", requireAuth, me);
router.post("/api/auth/avatar", requireAuth, avatarUpload.single("avatar"), safe(updateAvatar));
router.use(["/api/rooms", "/api/users"], requireAuth);
router.get("/api/users", safe(listUsers));
router.get("/api/rooms", safe(getMyRooms));
router.post("/api/rooms", safe(createRoom));
router.get("/api/rooms/public", safe(getPublicRooms)); 
router.post("/api/rooms/direct", safe(openDirect));
router.post("/api/rooms/:id/join", safe(joinRoom));
router.get("/api/rooms/:id/messages", safe(getRoomMessages));
router.get("/api/rooms/:id/search", safe(searchRoom));
router.post("/api/rooms/:id/upload", requireMember, fileUpload.single("file"), safe(uploadFile));
router.post("/api/auth/send-otp", otpLimiter, sendOtp);
router.post("/api/auth/register", authLimiter, register);
router.post("/api/auth/login", authLimiter, login);

export default router;