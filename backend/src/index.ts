import express from "express";
import cors from "cors";
import "dotenv/config";
import merchantProfileRouter from "./routes/merchantProfile.js";
import invoiceMetadataRouter from "./routes/invoiceMetadata.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/merchant-profile", merchantProfileRouter);
app.use("/api/invoice-metadata", invoiceMetadataRouter);

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
