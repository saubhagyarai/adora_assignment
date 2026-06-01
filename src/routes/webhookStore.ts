import { Router } from "express";
import { processStoreWebhook } from "../services/storeWebhookService";

const router = Router();

router.post("/", async (req, res) => {
  try {
    await processStoreWebhook(req.body);

    return res.status(200).json({
      success: true,
    });
  } catch (error) {
    console.error(error);

    return res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export { router as webhookStoreRouter };
