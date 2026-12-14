import express from "express";
import cors from "cors";
import { CLIENT_URL } from "./config/env";
import routes from "./routes";
import { Response, Request, NextFunction } from "express";
const app = express();
app.use(express.json());
app.use(cors({ origin: CLIENT_URL }));
app.use("/", routes);
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

export default app;