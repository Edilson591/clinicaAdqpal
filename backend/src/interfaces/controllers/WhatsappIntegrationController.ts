import type { NextFunction, Request, Response } from "express";
import prisma from "../../infrastructure/database/prismaClient";
import { PrismaWhatsappConnectionStateRepository } from "../../infrastructure/repositories/PrismaWhatsappConnectionStateRepository";
import { WhatsappConnectionService } from "../../application/services/WhatsappConnectionService";
import { AuditService } from "../../application/services/AuditService";
import { PrismaAuditLogRepository } from "../../infrastructure/repositories/PrismaAuditLogRepository";

const defaultService = new WhatsappConnectionService(
  new PrismaWhatsappConnectionStateRepository(prisma),
);
const defaultAudit = new AuditService(new PrismaAuditLogRepository(prisma));

export class WhatsappIntegrationController {
  constructor(
    private readonly service = defaultService,
    private readonly audit = defaultAudit,
  ) {}

  async status(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.json({ success: true, data: await this.service.reconcile() });
    } catch (error) {
      next(error);
    }
  }

  async operationalStatus(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const state = await this.service.reconcile();
      const status = state.status === "CONNECTED"
        ? "CONNECTED"
        : state.status === "DISCONNECTED" || state.status === "INSTANCE_NOT_FOUND"
          ? "DISCONNECTED"
          : "UNKNOWN";
      res.json({ success: true, data: { status, checkedAt: state.checkedAt } });
    } catch (error) {
      next(error);
    }
  }

  async connect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await this.service.connect();
      await this.audit.fromRequest(req, "UPDATE", "SYSTEM", {
        entityId: "whatsapp-evolution",
        after: { operation: "connect", status: data.status },
      });
      res.set("Cache-Control", "no-store").json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async disconnect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await this.service.disconnect();
      await this.audit.fromRequest(req, "UPDATE", "SYSTEM", {
        entityId: "whatsapp-evolution",
        after: { operation: "disconnect", status: data.status },
      });
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}
