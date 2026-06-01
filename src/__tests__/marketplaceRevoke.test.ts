import request from "supertest";
import { app } from "../index";
import { pool } from "../db/client";

describe("Marketplace Revoke", () => {
  beforeEach(async () => {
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
      ('u_42','MARKETPLACE',true,'GRANTED'),
      ('u_42','STORE',true,'RENEWAL')
    `);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("should revoke only marketplace entitlement", async () => {
    await request(app)
      .post("/webhooks/marketplace/revoke")
      .send({
        userIds: ["u_42"],
      });

    const marketplace = await pool.query(
      `
      SELECT *
      FROM entitlement_sources
      WHERE user_id='u_42'
      AND source='MARKETPLACE'
      `,
    );

    const store = await pool.query(
      `
      SELECT *
      FROM entitlement_sources
      WHERE user_id='u_42'
      AND source='STORE'
      `,
    );

    expect(marketplace.rows[0].active).toBe(false);

    expect(store.rows[0].active).toBe(true);
  });
});
