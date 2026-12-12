import { Router } from "express";
import { getMessages } from "../controllers/message.controller";
import { register, login, me } from "../controllers/auth.controller";
import { requireAuth } from "../middleware/auth.middleware";

const router = Router();

router.get("/", (_req, res) => { res.send("<h1>Hello, welcome to home</h1>"); });
router.get("/api/messages",requireAuth, getMessages);
router.post("/api/auth/register", register);
router.post("/api/auth/login", login);
router.get("/api/auth/me", requireAuth, me);


export default router;