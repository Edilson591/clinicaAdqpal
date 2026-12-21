import express from "express";
import request from "supertest";
import type { WhatsappConnectionService } from "../../application/services/WhatsappConnectionService";
import { createEvolutionWebhookRouter } from "../../interfaces/routes/evolutionWebhookRoutes";
import { errorMiddleware } from "../../interfaces/middlewares/errorMiddleware";

describe("POST /webhooks/evolution", () => {
  const originalEnv = process.env;
  const reconcile = jest.fn();
  const service = { reconcile } as unknown as WhatsappConnectionService;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      NODE_ENV: "test",
      EVOLUTION_API_URL: "https://evolution.example.com",
      EVOLUTION_API_KEY: "api-key",
      EVOLUTION_INSTANCE: "clinica",
      EVOLUTION_WEBHOOK_SECRET: "current-secret-with-at-least-32-characters",
      EVOLUTION_WEBHOOK_SECRET_PREVIOUS: "previous-secret-with-at-least-32-characters",
    };
    reconcile.mockResolvedValue({ status: "CONNECTED" });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  function app() {
    const instance = express();
    instance.use("/webhooks/evolution", createEvolutionWebhookRouter(service));
    instance.use(errorMiddleware);
    return instance;
  }

  it("fails closed before parsing when the secret is absent or invalid", async () => {
    const missing = await request(app())
      .post("/webhooks/evolution")
      .set("Content-Type", "application/json")
      .send("not-json");
    const invalid = await request(app())
      .post("/webhooks/evolution")
      .set("X-Evolution-Webhook-Secret", "wrong")
      .send({ event: "connection.update", instance: "clinica" });

    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
    expect(reconcile).not.toHaveBeenCalled();
  });

  it("fails closed when no webhook secret is configured", async () => {
    delete process.env.EVOLUTION_WEBHOOK_SECRET;
    delete process.env.EVOLUTION_WEBHOOK_SECRET_PREVIOUS;
    const response = await request(app())
      .post("/webhooks/evolution")
      .send({ event: "connection.update", instance: "clinica" });
    expect(response.status).toBe(503);
    expect(reconcile).not.toHaveBeenCalled();
  });

  it("accepts the previous rotation secret", async () => {
    const response = await request(app())
      .post("/webhooks/evolution")
      .set("X-Evolution-Webhook-Secret", "previous-secret-with-at-least-32-characters")
      .send({ event: "connection.update", instance: "clinica" });
    expect(response.status).toBe(204);
    expect(reconcile).toHaveBeenCalledWith(expect.any(Date));
  });

  it("rejects unsupported content, events, and instances", async () => {
    const content = await request(app())
      .post("/webhooks/evolution")
      .set("X-Evolution-Webhook-Secret", "current-secret-with-at-least-32-characters")
      .set("Content-Type", "text/plain")
      .send("event");
    const event = await request(app())
      .post("/webhooks/evolution")
      .set("X-Evolution-Webhook-Secret", "current-secret-with-at-least-32-characters")
      .send({ event: "messages.upsert", instance: "clinica" });
    const instance = await request(app())
      .post("/webhooks/evolution")
      .set("X-Evolution-Webhook-Secret", "current-secret-with-at-least-32-characters")
      .send({ event: "connection.update", instance: "production" });

    expect(content.status).toBe(415);
    expect(event.status).toBe(422);
    expect(instance.status).toBe(403);
    expect(reconcile).not.toHaveBeenCalled();
  });

  it("rejects payloads larger than 16kb", async () => {
    const response = await request(app())
      .post("/webhooks/evolution")
      .set("X-Evolution-Webhook-Secret", "current-secret-with-at-least-32-characters")
      .send({ event: "connection.update", instance: "clinica", padding: "x".repeat(17 * 1024) });
    expect(response.status).toBe(413);
    expect(reconcile).not.toHaveBeenCalled();
  });

  it("treats body state as untrusted and only requests reconciliation", async () => {
    const response = await request(app())
      .post("/webhooks/evolution")
      .set("X-Evolution-Webhook-Secret", "current-secret-with-at-least-32-characters")
      .send({
        event: "qrcode.updated",
        instance: "clinica",
        data: { state: "open", base64: "untrusted-qr" },
      });
    expect(response.status).toBe(204);
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(reconcile.mock.calls[0]).toHaveLength(1);
    expect(reconcile.mock.calls[0][0]).toBeInstanceOf(Date);
  });
});
