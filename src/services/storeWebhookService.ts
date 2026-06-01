import { pool } from "../db/client";
import { recalculateEntitlement } from "./entitlementService";

type StoreEventType =
  | "INITIAL_PURCHASE"
  | "RENEWAL"
  | "CANCELLATION"
  | "BILLING_ISSUE"
  | "EXPIRATION"
  | "UN_CANCELLATION";

interface StoreWebhookPayload {
  eventId: string;
  userId: string;
  type: StoreEventType;
  eventTimeMs: number;
  productId: string;
}

export async function processStoreWebhook(payload: StoreWebhookPayload) {
  validatePayload(payload);

  const duplicate = await pool.query(
    `
      SELECT event_id
      FROM store_events
      WHERE event_id = $1
    `,
    [payload.eventId],
  );

  if (duplicate.rowCount) {
    return;
  }

  await pool.query(
    `      INSERT INTO store_events
      (
        event_id,
        user_id,
        type,
        product_id,
        event_time_ms
      )
      VALUES
      (
        $1,
        $2,
        $3,
        $4,
        $5
      )
    `,
    [
      payload.eventId,
      payload.userId,
      payload.type,
      payload.productId,
      payload.eventTimeMs,
    ],
  );

  const existingSource = await pool.query(
    `
      SELECT *
      FROM entitlement_sources
      WHERE user_id = $1
      AND source = 'STORE'
    `,
    [payload.userId],
  );

  const current = existingSource.rows[0];

  if (
    current &&
    current.last_event_time_ms &&
    payload.eventTimeMs < current.last_event_time_ms
  ) {
    return;
  }

  const nextState = buildStoreState(payload.type);

  if (!current) {
    await pool.query(
      `
        INSERT INTO entitlement_sources
        (
          user_id,
          source,
          active,
          reason,
          last_event_time_ms
        )
        VALUES
        (
          $1,
          'STORE',
          $2,
          $3,
          $4
        )
      `,
      [payload.userId, nextState.active, nextState.reason, payload.eventTimeMs],
    );
  } else {
    await pool.query(
      `
        UPDATE entitlement_sources
        SET
          active = $1,
          reason = $2,
          last_event_time_ms = $3,
          updated_at = NOW()
        WHERE
          user_id = $4
          AND source = 'STORE'
      `,
      [nextState.active, nextState.reason, payload.eventTimeMs, payload.userId],
    );
  }

  await recalculateEntitlement(payload.userId);
}

function buildStoreState(type: StoreEventType) {
  switch (type) {
    case "INITIAL_PURCHASE":
      return {
        active: true,
        reason: "INITIAL_PURCHASE",
      };

    case "RENEWAL":
      return {
        active: true,
        reason: "RENEWAL",
      };

    case "CANCELLATION":
      return {
        active: true,
        reason: "CANCELLATION",
      };

    case "UN_CANCELLATION":
      return {
        active: true,
        reason: "UN_CANCELLATION",
      };

    case "BILLING_ISSUE":
      return {
        active: true,
        reason: "BILLING_ISSUE",
      };

    case "EXPIRATION":
      return {
        active: false,
        reason: "EXPIRATION",
      };

    default:
      throw new Error("Unknown event type");
  }
}

function validatePayload(payload: StoreWebhookPayload) {
  if (
    !payload.eventId ||
    !payload.userId ||
    !payload.type ||
    !payload.productId ||
    !payload.eventTimeMs
  ) {
    throw new Error("Invalid payload");
  }
}
