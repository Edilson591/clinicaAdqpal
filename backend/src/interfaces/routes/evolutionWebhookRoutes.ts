import { createHash, timingSafeEqual } from "crypto";
import { Router, json, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { getEvolutionConfig, getEvolutionWebhookConfig } from "../../config/evolution";
import type { WhatsappConnectionService } from "../../application/services/WhatsappConnectionService";
import prisma from "../../infrastructure/database/prismaClient";
import { PrismaWhatsappConnectionStateRepository } from "../../infrastructure/repositories/PrismaWhatsappConnectionStateRepository";
import { WhatsappConnectionService as DefaultWhatsappConnectionService } from "../../application/services/WhatsappConnectionService";

const payloadSchema = z.object({
  event: z.enum(["connection.update", "qrcode.updated"]),
  instance: z.string().trim().min(1).max(200),
});

const defaultService = new DefaultWhatsappConnectionService(
  new PrismaWhatsappConnectionStateRepository(prisma),
);

export function createEvolutionWebhookRouter(service: WhatsappConnectionService = defaultService): Router {
  const router = Router();
  router.post(
    "/",
    authenticateWebhook,
    requireJson,
    json({ limit: "16kb", type: "application/json" }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const parsed = payloadSchema.safeParse(req.body);
        const config = getEvolutionConfig();
        if (!parsed.success) {
          res.status(422).json({ success: false, message: "Evento inválido." });
          return;
        }
        if (!config) {
          res.status(503).json({ success: false, message: "Webhook indisponível." });
          return;
        }
        if (parsed.data.instance !== config.instance) {
          res.status(403).json({ success: false, message: "Instância não autorizada." });
          return;
        }

        await service.reconcile(new Date());
        res.status(204).send();
      } catch (error) {
        next(error);
      }
    },
    webhookParserError,
  );
  return router;
}

function authenticateWebhook(req: Request, res: Response, next: NextFunction): void {
  const config = getEvolutionWebhookConfig();
  if (!config) {
    res.status(503).json({ success: false, message: "Webhook indisponível." });
    return;
  }
  const supplied = req.get("x-evolution-webhook-secret") ?? "";
  const suppliedHash = digest(supplied);
  const currentMatches = timingSafeEqual(suppliedHash, digest(config.currentSecret));
  const previousMatches = timingSafeEqual(suppliedHash, digest(config.previousSecret ?? "invalid-previous-secret"));
  if (!currentMatches && !previousMatches) {
    res.status(401).json({ success: false, message: "Não autorizado." });
    return;
  }
  next();
}

function requireJson(req: Request, res: Response, next: NextFunction): void {
  if (!req.is("application/json")) {
    res.status(415).json({ success: false, message: "Content-Type não suportado." });
    return;
  }
  next();
}

function webhookParserError(error: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (isBodyParserError(error)) {
    const status = error.type === "entity.too.large" ? 413 : 400;
    res.status(status).json({ success: false, message: "Payload inválido." });
    return;
  }
  next(error);
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function isBodyParserError(error: unknown): error is { type: string } {
  return typeof error === "object" && error !== null && "type" in error && typeof error.type === "string";
}

export default createEvolutionWebhookRouter();
