import express from "express";
import dotenv from "dotenv";
dotenv.config();

import { runMigrations } from "./db/migrate";
import { webhookStoreRouter } from "./routes/webhookStore";
import { carrierMockRouter } from "./mock/carrier";
import { startCarrierPoller } from "./workers/carrierPoller";

const app = express();
app.use(express.json());

// Routes
app.use("/webhooks/store", webhookStoreRouter);
app.use("/mock", carrierMockRouter);

app.get("/", (req, res) => {
  res.send("API Running");
});

const PORT = process.env.PORT || 3000;

async function main() {
  await runMigrations();
  startCarrierPoller();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

main().catch(console.error);

export { app }; // for tests
