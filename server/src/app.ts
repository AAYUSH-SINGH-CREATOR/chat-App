import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import multer from "multer";
import swaggerUi from "swagger-ui-express";
import { CLIENT_URLS } from "./config/env";
import { swaggerSpec } from "./config/swagger";
import { UPLOAD_DIR } from "./config/upload";
import routes from "./routes";

const app = express();

app.use(cors({ origin: CLIENT_URLS }));
app.use(express.json());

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

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === "LIMIT_FILE_SIZE" ? "File is too large" : err.message;
    return res.status(400).json({ error: msg });
  }
  if ((err as { status?: number }).status === 400) {
    return res.status(400).json({ error: (err as Error).message });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

export default app;