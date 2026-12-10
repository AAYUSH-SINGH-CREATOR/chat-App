import { Request, Response } from "express";
import { getRecentMessages } from "../services/message.service";

export const getMessages = async (_req: Request, res: Response) => {
  try {
    const messages = await getRecentMessages();
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load messages" });
  }
};