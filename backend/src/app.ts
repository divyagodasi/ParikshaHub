
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import candidateRoutes from "./routes/candidate.routes";
import paymentRoutes from "./routes/payment.routes";
import failedJobRoutes from "./routes/failed-job.routes";
import allocationRoutes from "./routes/allocation.routes";
import admitCardRoutes from "./routes/admit-card.routes";
import scanRoutes from "./routes/scan.routes";
import resultRoutes from "./routes/result.routes";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "8mb" }));

app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    message: "ParikshaHub backend is running!",
  });
});

app.use("/api/candidates", candidateRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/failed-jobs", failedJobRoutes);
app.use("/api/allocations", allocationRoutes);
app.use("/api/admit-cards", admitCardRoutes);
app.use("/api/scans", scanRoutes);
app.use("/api/results", resultRoutes);

export default app;
