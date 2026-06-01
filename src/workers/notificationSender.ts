import cron from "node-cron";
import { pool } from "../db/client";

export function startNotificationSender() {
  // every minute
  //   cron.schedule("*/10 * * * * *", async () =>
  cron.schedule("* * * * *", async () => {
    console.log("Notification worker running");

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const result = await client.query(`
        SELECT *
        FROM notifications
        WHERE sent_at IS NULL
          AND scheduled_for <= NOW()
        FOR UPDATE SKIP LOCKED
      `);

      for (const notification of result.rows) {
        console.log(`Sending PREMIUM_EXPIRES_SOON to ${notification.user_id}`);

        await client.query(
          `
          UPDATE notifications
          SET sent_at = NOW()
          WHERE id = $1
          `,
          [notification.id],
        );
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(error);
    } finally {
      client.release();
    }
  });
}
