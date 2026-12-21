import type { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { DomainError } from "../../domain/errors/DomainError";
import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";

interface ErrorResponse {
  success: false;
  message: string;
  errors?: Record<string, string[]>;
  requestId?: string;
}

function logError(req: Request, res: Response, status: number, category: string, error?: unknown): string {
  const requestId = typeof res.locals.requestId === "string" ? res.locals.requestId : randomUUID();
  res.setHeader("X-Request-Id", requestId);
  const route = typeof req.route?.path === "string" && /^\/[a-zA-Z0-9_/:.-]*$/.test(req.route.path)
    ? req.route.path : undefined;
  const code = error instanceof Prisma.PrismaClientKnownRequestError && /^P\d{4}$/.test(error.code)
    ? error.code : undefined;
  console.error("[API] Falha na requisição", { requestId, method: req.method, status, category, ...(route ? { route } : {}), ...(code ? { code } : {}) });
  return requestId;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorMiddleware: ErrorRequestHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const isProd = process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
  const hidesValidationDetails = ["POST", "PUT", "PATCH"].includes(req.method);

  // Erros de validação Zod
  if (err instanceof ZodError) {
    if (hidesValidationDetails) {
      res.status(422).json({
        success: false,
        message: "Dados inválidos. Verifique as informações enviadas.",
      });
      return;
    }

    const errors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const field = issue.path.join(".");
      errors[field] = errors[field] ?? [];
      errors[field].push(issue.message);
    }
    const body: ErrorResponse = {
      success: false,
      message: "Dados inválidos.",
      errors,
    };
    res.status(422).json(body);
    return;
  }

  // Erros de domínio tipados
  if (err instanceof DomainError) {
    const message = isProd && err.statusCode >= 500 ? "Erro interno do servidor." : err.message;
    const requestId = err.statusCode >= 500 ? logError(req, res, err.statusCode, "DOMAIN_ERROR") : undefined;
    const body: ErrorResponse = { success: false, message, ...(requestId ? { requestId } : {}) };
    res.status(err.statusCode).json(body);
    return;
  }

  // Erros inesperados
  const message = isProd
    ? "Erro interno do servidor."
    : err instanceof Error
      ? err.message
      : "Erro desconhecido.";

  const category = err instanceof Prisma.PrismaClientKnownRequestError ? "DATABASE"
    : err instanceof Prisma.PrismaClientInitializationError ? "DATABASE_CONNECTION"
      : err instanceof Prisma.PrismaClientValidationError ? "DATABASE_VALIDATION" : "UNEXPECTED";
  const requestId = logError(req, res, 500, category, err);
  if (!isProd && err instanceof Error) {
    console.error(
      `[ERROR] ${err.name}: ${err.message}`,
      isProd ? undefined : err.stack,
    );
  } else if (!isProd) {
    console.error("[ERROR] Erro desconhecido:", err);
  }

  res.status(500).json({ success: false, message, requestId });
};
