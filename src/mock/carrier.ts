import { Router } from "express";

export const carrierMockRouter = Router();

carrierMockRouter.get("/carrier/plan", (req, res) => {
  const random = Math.random();

  let status: "active" | "inactive" | "api_error";

  if (random < 0.85) {
    status = "active";
  } else if (random < 0.95) {
    status = "inactive";
  } else {
    status = "api_error";
  }

  res.json({ status });
});
