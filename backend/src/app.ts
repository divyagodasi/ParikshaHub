
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import candidateRoutes from "./routes/candidate.routes";
import paymentRoutes from "./routes/payment.routes";
import failedJobRoutes from "./routes/failed-job.routes";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    message: "ParikshaHub backend is running!",
  });
});

app.use("/api/candidates", candidateRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/failed-jobs", failedJobRoutes);

export default app;
