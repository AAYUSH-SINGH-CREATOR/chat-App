import { Router, Response, RequestHandler } from "express";
import {
  register,
  login,
  me,
  sendOtp,
  updateAvatar,
} from "../controllers/auth.controller";
import {
  searchUsers,
  getMyRooms,
  openDirect,
  getRoomMessages,
  searchRoom,
  uploadFile,
  requireMember,
} from "../controllers/room.controller";
import { requireAuth, AuthRequest } from "../middleware/auth.middleware";
import { fileUpload, avatarUpload, verifyFileContent } from "../config/upload";
import { apiLimiter, authLimiter, otpLimiter } from "../middleware/rateLimit";

const router = Router();

const safe =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req as AuthRequest, res).catch(next);
  };

router.get("/", (_req, res) => {
  res.send("<h1>Hello, welcome to home</h1>");
});

router.use("/api", apiLimiter);

router.post("/api/auth/send-otp", otpLimiter, sendOtp);
router.post("/api/auth/register", authLimiter, register);
router.post("/api/auth/login", authLimiter, login);
router.get("/api/auth/me", requireAuth, me);
router.post(
  "/api/auth/avatar",
  requireAuth,
  avatarUpload.single("avatar"),
  verifyFileContent,
  safe(updateAvatar)
);

// logged-in user
router.use(["/api/rooms", "/api/users"], requireAuth);

router.get("/api/users", safe(searchUsers));
router.get("/api/rooms", safe(getMyRooms));
router.post("/api/rooms/direct", safe(openDirect));
router.get("/api/rooms/:id/messages", safe(getRoomMessages));
router.get("/api/rooms/:id/search", safe(searchRoom));
router.post(
  "/api/rooms/:id/upload",
  requireMember,
  fileUpload.single("file"),
  verifyFileContent,
  safe(uploadFile)
);

export default router;