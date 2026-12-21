import express, { type NextFunction, type Request, type Response } from "express";
import request from "supertest";
import type { WhatsappIntegrationController } from "../../interfaces/controllers/WhatsappIntegrationController";
import { createWhatsappIntegrationRouter } from "../../interfaces/routes/whatsappIntegrationRoutes";
import { errorMiddleware } from "../../interfaces/middlewares/errorMiddleware";
import { ROLES } from "../../interfaces/middlewares/requireRole";

describe("WhatsApp integration routes", () => {
  const status = jest.fn((_req: Request, res: Response) => res.json({ success: true }));
  const operationalStatus = jest.fn((_req: Request, res: Response) => res.json({ success: true }));
  const connect = jest.fn((_req: Request, res: Response) => res.json({ success: true }));
  const disconnect = jest.fn((_req: Request, res: Response) => res.json({ success: true }));
  const controller = { status, operationalStatus, connect, disconnect } as unknown as WhatsappIntegrationController;

  function app(roleId: number) {
    const instance = express();
    const authenticate = (req: Request, _res: Response, next: NextFunction) => {
      req.userRoleId = roleId;
      next();
    };
    instance.use("/integrations/whatsapp", createWhatsappIntegrationRouter(controller, authenticate));
    instance.use(errorMiddleware);
    return instance;
  }

  beforeEach(() => jest.clearAllMocks());

  it("allows appointment roles to read only operational status", async () => {
    const operational = await request(app(ROLES.RECEPTIONIST)).get("/integrations/whatsapp/operational-status");
    const administrative = await request(app(ROLES.RECEPTIONIST)).get("/integrations/whatsapp/status");
    expect(operational.status).toBe(200);
    expect(administrative.status).toBe(403);
    expect(operationalStatus).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
  });

  it("allows only admins to manage the connection", async () => {
    expect((await request(app(ROLES.ADMIN)).post("/integrations/whatsapp/connect")).status).toBe(200);
    expect((await request(app(ROLES.ADMIN)).post("/integrations/whatsapp/disconnect")).status).toBe(200);
    expect((await request(app(ROLES.DOCTOR)).post("/integrations/whatsapp/connect")).status).toBe(403);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
