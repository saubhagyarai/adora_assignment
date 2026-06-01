import { pool } from "../db/client";

export async function scheduleExpirationNotification(
  userId: string,
  expiresAt: Date | null,
) {
  if (!expiresAt) {
    return;
  }

  const now = new Date();

  const diffMs = expiresAt.getTime() - now.getTime();

  const hoursRemaining = diffMs / (1000 * 60 * 60);

  if (hoursRemaining <= 24 && hoursRemaining > 0) {
    await pool.query(
      `
      INSERT INTO notifications
      (
        user_id,
        type,
        scheduled_for
      )
      VALUES
      (
        $1,
        'PREMIUM_EXPIRES_SOON',
        $2
      )
      ON CONFLICT DO NOTHING
      `,
      [userId, expiresAt],
    );
  }
}
