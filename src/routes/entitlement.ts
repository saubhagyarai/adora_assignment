import { Router } from "express";
import { pool } from "../db/client";

export const entitlementRouter = Router();

entitlementRouter.get("/:id/entitlement", async (req, res) => {
  try {
    const userId = req.params.id;

    const result = await pool.query(
      `
      SELECT
        active,
        source,
        expires_at,
        last_changed_at,
        reason
      FROM entitlements
      WHERE user_id = $1
      `,
      [userId],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: "User entitlement not found",
      });
    }

    const entitlement = result.rows[0];

    return res.json({
      active: entitlement.active,
      source: entitlement.source,
      expiresAt: entitlement.expires_at,
      lastChangedAt: entitlement.last_changed_at,
      reason: entitlement.reason,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      error: "Internal Server Error",
    });
  }
});
