import express from "express";
import dotenv from "dotenv";
dotenv.config();

import { runMigrations } from "./db/migrate";
import { webhookStoreRouter } from "./routes/webhookStore";
import { carrierMockRouter } from "./mock/carrier";
import { startCarrierPoller } from "./workers/carrierPoller";
import { webhookMarketplaceRouter } from "./routes/webhookMarketplace";
import { entitlementRouter } from "./routes/entitlement";
import { startNotificationSender } from "./workers/notificationSender";

const app = express();
app.use(express.json());

// Routes
app.use("/webhooks/store", webhookStoreRouter);
app.use("/mock", carrierMockRouter);
app.use("/webhooks/marketplace", webhookMarketplaceRouter);
app.use("/users", entitlementRouter);

// Health check endpoint
app.get("/health", (req, res) => {
  res.send("API is healthy");
});

const PORT = process.env.PORT || 3000;

async function main() {
  await runMigrations();
  startCarrierPoller();
  startNotificationSender();

  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

main().catch(console.error);

export { app }; // for tests
