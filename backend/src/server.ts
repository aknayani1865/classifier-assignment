import express, { Request, Response } from "express";
import cors from "cors";
import { classify } from "./classifier";
import { ClassifyRequest } from "./types";

const app = express();
const PORT = process.env.PORT ?? 4000;

app.use(cors());
app.use(express.json());

app.post("/classify", (req: Request<object, object, ClassifyRequest>, res: Response) => {
  const { runs } = req.body;

  if (!runs || !Array.isArray(runs)) {
    res.status(400).json({ error: "Invalid payload. Expected { runs: [...] }" });
    return;
  }

  const result = classify(runs);
  res.json(result);
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "testdino-classifier" });
});

app.listen(PORT, () => {
  console.log(`TestDino API running at http://localhost:${PORT}`);
});
