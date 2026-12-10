import express from "express";
import cors from "cors";
import { CLIENT_URL } from "./config/env";
import routes from "./routes";

const app = express();
app.use(express.json());
app.use(cors({ origin: CLIENT_URL }));
app.use("/", routes);

export default app;