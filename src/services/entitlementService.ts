import { pool } from "../db/client";
import { scheduleExpirationNotification } from "./notificationService";

const PRIORITY = ["STORE", "CARRIER", "MARKETPLACE"];

export async function recalculateEntitlement(userId: string) {
  const sourceResult = await pool.query(
    `
      SELECT *
      FROM entitlement_sources
      WHERE user_id = $1
    `,
    [userId],
  );

  const sources = sourceResult.rows;

  const activeSources = sources.filter((s) => s.active);

  let active = false;
  let source = "NONE";
  let expiresAt = null;
  let reason = null;

  if (activeSources.length > 0) {
    active = true;

    activeSources.sort(
      (a, b) => PRIORITY.indexOf(a.source) - PRIORITY.indexOf(b.source),
    );

    const winner = activeSources[0];

    source = winner.source;
    expiresAt = winner.expires_at;
    reason = winner.reason;
  } else {
    const latestSource = [...sources].sort(
      (a, b) => (b.last_event_time_ms || 0) - (a.last_event_time_ms || 0),
    )[0];

    if (latestSource) {
      reason = latestSource.reason;
    }
  }

  await pool.query(
    `
      INSERT INTO entitlements
      (
        user_id,
        active,
        source,
        expires_at,
        last_changed_at,
        reason
      )
      VALUES
      (
        $1,
        $2,
        $3,
        $4,
        NOW(),
        $5
      )
      ON CONFLICT (user_id)
      DO UPDATE
      SET
        active = EXCLUDED.active,
        source = EXCLUDED.source,
        expires_at = EXCLUDED.expires_at,
        reason = EXCLUDED.reason,
        last_changed_at = NOW()
    `,
    [userId, active, source, expiresAt, reason],
  );

  await scheduleExpirationNotification(
    userId,
    expiresAt ? new Date(expiresAt) : null,
  );
}
