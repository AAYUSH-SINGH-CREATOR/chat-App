import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import multer from "multer";
import swaggerUi from "swagger-ui-express";
import { pinoHttp } from "pino-http";
import { env, CLIENT_ORIGINS } from "./config/env";
import { logger } from "./config/logger";
import { prisma } from "./config/prisma";
import { redis } from "./config/redis";
import { swaggerSpec } from "./config/swagger";
import { UPLOAD_DIR } from "./config/upload";
import routes from "./routes";

const app = express();

app.set("trust proxy", env.TRUST_PROXY);

app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === "/health" } }));

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

app.use(cors({ origin: CLIENT_ORIGINS }));
app.use(express.json({ limit: "10kb" })); 

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    if (redis) await redis.ping();
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});

app.use(
  "/uploads",
  express.static(UPLOAD_DIR, {
    setHeaders: (res, filePath) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (!/\.(jpg|png|gif|webp)$/.test(filePath)) {
        res.setHeader("Content-Disposition", "attachment");
      }
    },
  })
);

app.get("/api-docs.json", (_req, res) => {
  res.json(swaggerSpec);
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, { explorer: true }));

app.use("/", routes);

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === "LIMIT_FILE_SIZE" ? "File is too large" : err.message;
    return res.status(400).json({ error: msg });
  }
  if ((err as { status?: number }).status === 400) {
    return res.status(400).json({ error: (err as Error).message });
  }
  req.log.error({ err }, "Unhandled error");
  res.status(500).json({ error: "Something went wrong" });
});

export default app;