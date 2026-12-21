import express from "express";
import request from "supertest";
import { DomainError } from "../../domain/errors/DomainError";
import { errorMiddleware } from "../../interfaces/middlewares/errorMiddleware";

describe("API error diagnostics", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercelEnv = process.env.VERCEL_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = originalVercelEnv;
    jest.restoreAllMocks();
  });

  it("logs domain failures with a request identifier without exposing the error", async () => {
    process.env.VERCEL_ENV = "production";
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    const app = express();
    app.get("/patients/:id", () => { throw new DomainError("private patient information", 500); });
    app.use(errorMiddleware);
    const response = await request(app).get("/patients/example-private-id");
    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Erro interno do servidor.");
    expect(response.headers["x-request-id"]).toBe(response.body.requestId);
    expect(log).toHaveBeenCalledWith("[API] Falha na requisição", expect.objectContaining({
      requestId: response.body.requestId, method: "GET", route: "/patients/:id", category: "DOMAIN_ERROR",
    }));
    expect(JSON.stringify(log.mock.calls)).not.toContain("private patient information");
    expect(JSON.stringify(log.mock.calls)).not.toContain("example-private-id");
  });

  it("hides unexpected errors in production while preserving their correlation ID", async () => {
    process.env.VERCEL_ENV = "production";
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    const app = express();
    app.get("/test", () => { throw new Error("sensitive secret"); });
    app.use(errorMiddleware);
    const response = await request(app).get("/test");
    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Erro interno do servidor.");
    expect(response.body.requestId).toBe(response.headers["x-request-id"]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive secret");
  });
});
