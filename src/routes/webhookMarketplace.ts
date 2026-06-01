import { Router } from "express";
import { revokeMarketplaceUsers } from "../services/marketplaceService";

export const webhookMarketplaceRouter = Router();

webhookMarketplaceRouter.post("/revoke", async (req, res) => {
  try {
    const { userIds } = req.body;

    if (!Array.isArray(userIds)) {
      return res.status(400).json({
        error: "userIds must be an array",
      });
    }

    await revokeMarketplaceUsers(userIds);

    return res.json({
      success: true,
      revokedUsers: userIds.length,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      error: "Internal Server Error",
    });
  }
});
