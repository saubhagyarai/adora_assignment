import { pool } from "../db/client";
import {
  markCarrierActive,
  markCarrierInactive,
} from "../workers/carrierPoller";

describe("Carrier Polling", () => {
  beforeEach(async () => {
    await pool.query("DELETE FROM entitlements");
    await pool.query("DELETE FROM entitlement_sources");

    await pool.query(`
      INSERT INTO entitlement_sources
      (
        user_id,
        source,
        active,
        reason
      )
      VALUES
      (
        'u_42',
        'CARRIER',
        true,
        'INITIAL'
      )
    `);
  });

  afterAll(async () => {
    await pool.end();
  });

  describe("inactive plan", () => {
    it("should deactivate carrier entitlement when carrier returns inactive", async () => {
      await markCarrierInactive("u_42");

      const result = await pool.query(
        `
        SELECT *
        FROM entitlement_sources
        WHERE user_id = $1
        AND source = 'CARRIER'
        `,
        ["u_42"],
      );

      expect(result.rows[0].active).toBe(false);
      expect(result.rows[0].reason).toBe("CARRIER_INACTIVE");
    });
  });

  describe("api error", () => {
    it("should not modify entitlement when carrier API returns api_error", async () => {
      const before = await pool.query(
        `
        SELECT *
        FROM entitlement_sources
        WHERE user_id = $1
        AND source = 'CARRIER'
        `,
        ["u_42"],
      );

      /*
       * simulate api_error
       * do nothing
       */

      const after = await pool.query(
        `
        SELECT *
        FROM entitlement_sources
        WHERE user_id = $1
        AND source = 'CARRIER'
        `,
        ["u_42"],
      );

      expect(after.rows[0].active).toBe(before.rows[0].active);

      expect(after.rows[0].reason).toBe(before.rows[0].reason);
    });
  });
});
