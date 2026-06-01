import { pool } from "../db/client";
import { scheduleExpirationNotification } from "../services/notificationService";

describe("Expiration Notifications", () => {
  beforeEach(async () => {
    await pool.query("DELETE FROM notifications");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("should schedule notification once", async () => {
    const expiresAt = new Date();

    expiresAt.setHours(expiresAt.getHours() + 10);

    await scheduleExpirationNotification("u_42", expiresAt);

    await scheduleExpirationNotification("u_42", expiresAt);

    const result = await pool.query(`
      SELECT *
      FROM notifications
      WHERE user_id='u_42'
    `);

    expect(result.rows.length).toBe(1);
  });

  it("should not schedule notification if expiry is more than 24h away", async () => {
    const expiresAt = new Date();

    expiresAt.setHours(expiresAt.getHours() + 48);

    await scheduleExpirationNotification("u_42", expiresAt);

    const result = await pool.query(`
      SELECT *
      FROM notifications
      WHERE user_id='u_42'
    `);

    expect(result.rows.length).toBe(0);
  });
});
