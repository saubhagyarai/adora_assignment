import cron from "node-cron";
import { pool } from "../db/client";
import { recalculateEntitlement } from "../services/entitlementService";

export function startCarrierPoller() {
  //   cron.schedule("*/5 * * * * *", async () => {
  cron.schedule("*/5 * * * *", async () => {
    console.log("Carrier poller running");

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const result = await client.query(`
        SELECT *
        FROM entitlement_sources
        WHERE source='CARRIER'
        FOR UPDATE SKIP LOCKED
      `);

      await client.query("COMMIT");

      for (const row of result.rows) {
        await processCarrierUser(row.user_id);
      }
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(error);
    } finally {
      client.release();
    }
  });
}

async function processCarrierUser(userId: string) {
  try {
    const response = await fetch(
      `http://localhost:3000/mock/carrier/plan?userId=${userId}`,
    );

    const data = await response.json();

    switch (data.status) {
      case "active":
        await markCarrierActive(userId);
        break;

      case "inactive":
        await markCarrierInactive(userId);
        break;

      case "api_error":
        console.log(`Carrier API error for ${userId}`);
        break;
    }
  } catch (error) {
    console.error(error);
  }
}

export async function markCarrierActive(userId: string) {
  await pool.query(
    `
    UPDATE entitlement_sources
    SET
      active = true,
      reason = 'CARRIER_ACTIVE',
      updated_at = NOW()
    WHERE user_id = $1
      AND source='CARRIER'
    `,
    [userId],
  );

  await recalculateEntitlement(userId);
}

export async function markCarrierInactive(userId: string) {
  await pool.query(
    `
    UPDATE entitlement_sources
    SET
      active = false,
      reason = 'CARRIER_INACTIVE',
      updated_at = NOW()
    WHERE user_id = $1
      AND source='CARRIER'
    `,
    [userId],
  );
  await recalculateEntitlement(userId);
}
