import { processStoreWebhook } from "../services/storeWebhookService";
import { pool } from "../db/client";

describe("Store Webhook Processing", () => {
  beforeEach(async () => {
    await pool.query("DELETE FROM entitlements");
    await pool.query("DELETE FROM entitlement_sources");
    await pool.query("DELETE FROM store_events");
  });

  afterAll(async () => {
    await pool.end();
  });

  describe("Duplicate events", () => {
    it("should ignore duplicate eventIds", async () => {
      const payload = {
        eventId: "evt_duplicate",
        userId: "u_1",
        type: "INITIAL_PURCHASE" as const,
        eventTimeMs: 1000,
        productId: "premium_monthly",
      };

      await processStoreWebhook(payload);
      await processStoreWebhook(payload);

      const result = await pool.query(
        `
      SELECT *
      FROM store_events
      WHERE event_id = $1
      `,
        ["evt_duplicate"],
      );

      expect(result.rowCount).toBe(1);
    });
  });

  describe("Out-of-order events", () => {
    it("should ignore older events that arrive after newer events", async () => {
      await processStoreWebhook({
        eventId: "evt_new",
        userId: "u_2",
        type: "RENEWAL",
        eventTimeMs: 2000,
        productId: "premium_monthly",
      });

      await processStoreWebhook({
        eventId: "evt_old",
        userId: "u_2",
        type: "INITIAL_PURCHASE",
        eventTimeMs: 1000,
        productId: "premium_monthly",
      });

      const source = await pool.query(
        `
        SELECT *
        FROM entitlement_sources
        WHERE user_id = $1
        AND source = 'STORE'
        `,
        ["u_2"],
      );

      expect(source.rows[0].last_event_time_ms).toBe("2000");
      expect(source.rows[0].reason).toBe("RENEWAL");
    });
  });

  describe("Late arriving events", () => {
    it("should ignore very old events arriving late", async () => {
      await processStoreWebhook({
        eventId: "evt_recent",
        userId: "u_3",
        type: "RENEWAL",
        eventTimeMs: 5000,
        productId: "premium_monthly",
      });

      await processStoreWebhook({
        eventId: "evt_late",
        userId: "u_3",
        type: "INITIAL_PURCHASE",
        eventTimeMs: 1000,
        productId: "premium_monthly",
      });

      const source = await pool.query(
        `
        SELECT *
        FROM entitlement_sources
        WHERE user_id = $1
        AND source = 'STORE'
        `,
        ["u_3"],
      );

      expect(source.rows[0].last_event_time_ms).toBe("5000");
      expect(source.rows[0].reason).toBe("RENEWAL");
    });
  });

  describe("State transitions", () => {
    it("INITIAL_PURCHASE should activate entitlement", async () => {
      await processStoreWebhook({
        eventId: "evt_purchase",
        userId: "u_4",
        type: "INITIAL_PURCHASE",
        eventTimeMs: 1000,
        productId: "premium_monthly",
      });

      const entitlement = await pool.query(
        `
        SELECT *
        FROM entitlements
        WHERE user_id = $1
        `,
        ["u_4"],
      );

      expect(entitlement.rows[0].active).toBe(true);
      expect(entitlement.rows[0].source).toBe("STORE");
      expect(entitlement.rows[0].reason).toBe("INITIAL_PURCHASE");
    });

    it("RENEWAL should keep entitlement active", async () => {
      await processStoreWebhook({
        eventId: "evt_renewal",
        userId: "u_5",
        type: "RENEWAL",
        eventTimeMs: 1000,
        productId: "premium_monthly",
      });

      const entitlement = await pool.query(
        `
        SELECT *
        FROM entitlements
        WHERE user_id = $1
        `,
        ["u_5"],
      );

      expect(entitlement.rows[0].active).toBe(true);
      expect(entitlement.rows[0].reason).toBe("RENEWAL");
    });

    it("EXPIRATION should deactivate entitlement", async () => {
      await processStoreWebhook({
        eventId: "evt_expire",
        userId: "u_6",
        type: "EXPIRATION",
        eventTimeMs: 1000,
        productId: "premium_monthly",
      });

      const entitlement = await pool.query(
        `
        SELECT *
        FROM entitlements
        WHERE user_id = $1
        `,
        ["u_6"],
      );

      expect(entitlement.rows[0].active).toBe(false);
    });

    it("CANCELLATION should keep entitlement active", async () => {
      await processStoreWebhook({
        eventId: "evt_cancel",
        userId: "u_7",
        type: "CANCELLATION",
        eventTimeMs: 1000,
        productId: "premium_monthly",
      });

      const entitlement = await pool.query(
        `
        SELECT *
        FROM entitlements
        WHERE user_id = $1
        `,
        ["u_7"],
      );

      expect(entitlement.rows[0].active).toBe(true);
      expect(entitlement.rows[0].reason).toBe("CANCELLATION");
    });

    it("UN_CANCELLATION should keep entitlement active", async () => {
      await processStoreWebhook({
        eventId: "evt_uncancel",
        userId: "u_8",
        type: "UN_CANCELLATION",
        eventTimeMs: 1000,
        productId: "premium_monthly",
      });

      const entitlement = await pool.query(
        `
        SELECT *
        FROM entitlements
        WHERE user_id = $1
        `,
        ["u_8"],
      );

      expect(entitlement.rows[0].active).toBe(true);
      expect(entitlement.rows[0].reason).toBe("UN_CANCELLATION");
    });

    it("BILLING_ISSUE should keep entitlement active", async () => {
      await processStoreWebhook({
        eventId: "evt_billing",
        userId: "u_9",
        type: "BILLING_ISSUE",
        eventTimeMs: 1000,
        productId: "premium_monthly",
      });

      const entitlement = await pool.query(
        `
        SELECT *
        FROM entitlements
        WHERE user_id = $1
        `,
        ["u_9"],
      );

      expect(entitlement.rows[0].active).toBe(true);
      expect(entitlement.rows[0].reason).toBe("BILLING_ISSUE");
    });
  });
});
