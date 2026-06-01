import { pool } from "../db/client";
import { recalculateEntitlement } from "./entitlementService";

export async function revokeMarketplaceUsers(userIds: string[]) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    for (const userId of userIds) {
      await client.query(
        `
        UPDATE entitlement_sources
        SET
          active = false,
          reason = 'MARKETPLACE_REVOKED',
          updated_at = NOW()
        WHERE user_id = $1
        AND source = 'MARKETPLACE'
        `,
        [userId],
      );
    }

    await client.query("COMMIT");

    for (const userId of userIds) {
      await recalculateEntitlement(userId);
    }
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
