import request from "supertest";
import { app } from "../index";
import { pool } from "../db/client";

describe("GET /users/:id/entitlement", () => {
  beforeEach(async () => {
    await pool.query("DELETE FROM entitlements");

    await pool.query(`
      INSERT INTO entitlements
      (
        user_id,
        active,
        source,
        last_changed_at,
        reason
      )
      VALUES
      (
        'u_42',
        true,
        'STORE',
        NOW(),
        'RENEWAL'
      )
    `);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("should return canonical entitlement", async () => {
    const response = await request(app).get("/users/u_42/entitlement");

    expect(response.status).toBe(200);

    expect(response.body.active).toBe(true);

    expect(response.body.source).toBe("STORE");

    expect(response.body.reason).toBe("RENEWAL");
  });

  it("should return 404 when user does not exist", async () => {
    const response = await request(app).get("/users/u_999/entitlement");

    expect(response.status).toBe(404);
  });
});
