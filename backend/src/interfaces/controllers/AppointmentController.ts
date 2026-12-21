import type { Request, Response, NextFunction } from "express";
import { createHash } from "node:crypto";
import type {
  CreateAppointmentDTO,
  UpdateAppointmentDTO,
  SendWhatsAppDTO,
  ListAppointmentsQuery,
  ListByPartyQuery,
} from "../../application/dtos/AppointmentDTOs";
import { sseManager } from "../../infrastructure/sse/SSEManager";
import { parsePagination } from "../../domain/shared/pagination";
import {
  ListAppointmentsQuerySchema,
  ListByPartyQuerySchema,
} from "../../application/dtos/AppointmentDTOs";
import { DomainError, NotFoundError } from "../../domain/errors/DomainError";

const ROLE_DOCTOR = 3;
import { CreateAppointment } from "../../application/use-cases/CreateAppointment";
import {
  GetAppointment,
  ListAppointments,
  ListAppointmentsByPatient,
  ListAppointmentsByUser,
} from "../../application/use-cases/GetAppointment";
import { UpdateAppointment } from "../../application/use-cases/UpdateAppointment";
import { DeleteAppointment } from "../../application/use-cases/DeleteAppointment";
import { sendNotification } from "../../infrastructure/queue/NotificationWorker";
import prisma from "../../infrastructure/database/prismaClient";
import { PrismaAppointmentRepository } from "../../infrastructure/repositories/PrismaAppointmentRepository";
import { PrismaAuditLogRepository } from "../../infrastructure/repositories/PrismaAuditLogRepository";
import { AuditService } from "../../application/services/AuditService";
import { CachedAppointmentRepository } from "../../infrastructure/cache/CachedAppointmentRepository";
import { getRedisClient } from "../../infrastructure/cache/RedisClient";
import { optionalRepositoryCache } from "../../infrastructure/cache/optionalRepositoryCache";
import type { IAppointmentRepository } from "../../domain/repositories/IAppointmentRepository";

const appointmentRepository = optionalRepositoryCache<IAppointmentRepository>(
  new PrismaAppointmentRepository(prisma),
  (repository) => new CachedAppointmentRepository(repository, getRedisClient()),
);
const auditService = new AuditService(new PrismaAuditLogRepository(prisma));

export class AppointmentController {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = req.body as CreateAppointmentDTO;
      const appointment = await new CreateAppointment(
        appointmentRepository,
      ).execute(dto);

      // Garante atomicamente um único prontuário por paciente.
      await prisma.medicalRecord.upsert({
        where: { patientId: appointment.patientId },
        create: {
          appointmentId: appointment.id,
          patientId: appointment.patientId,
        },
        update: {},
      });

      sseManager.broadcast("appointment_created", appointment, appointment.userId);
      auditService.create(req, "APPOINTMENT", appointment.id);
      res.status(201).json({
        success: true,
        message: "Consulta criada com sucesso.",
        data: appointment,
      });
    } catch (err) {
      next(err);
    }
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = ListAppointmentsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new DomainError(parsed.error.errors[0].message, 400);
      }
      const filters: ListAppointmentsQuery = parsed.data;

      // Médico só enxerga as próprias consultas
      if (req.userRoleId === ROLE_DOCTOR) {
        filters.userId = req.userId;
      }

      const pagination = parsePagination(req.query);
      const result = await new ListAppointments(appointmentRepository).execute(
        filters,
        pagination,
      );
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }

  async getById(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const appointment = await new GetAppointment(
        appointmentRepository,
      ).execute(req.params.id as string);

      if (req.userRoleId === ROLE_DOCTOR && appointment.userId !== req.userId) {
        throw new NotFoundError("Consulta");
      }

      auditService.view(req, "APPOINTMENT", appointment.id);
      res.status(200).json({ success: true, data: appointment });
    } catch (err) {
      next(err);
    }
  }

  async getByPatient(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const parsed = ListByPartyQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new DomainError(parsed.error.errors[0].message, 400);
      }
      let appointments = await new ListAppointmentsByPatient(
        appointmentRepository,
      ).execute(
        req.params.patientId as string,
        parsed.data as ListByPartyQuery,
      );

      // Médico vê apenas suas próprias consultas com esse paciente
      if (req.userRoleId === ROLE_DOCTOR) {
        appointments = appointments.filter((a) => a.userId === req.userId);
      }

      res.status(200).json({ success: true, data: appointments });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await new GetAppointment(
        appointmentRepository,
      ).execute(id);
      if (req.userRoleId === ROLE_DOCTOR && existing.userId !== req.userId) {
        throw new NotFoundError("Consulta");
      }

      const dto = req.body as UpdateAppointmentDTO;
      const appointment = await new UpdateAppointment(
        appointmentRepository,
      ).execute(id, dto);

      sseManager.broadcast("appointment_updated", appointment, appointment.userId);
      auditService.update(req, "APPOINTMENT", appointment.id);
      res.status(200).json({
        success: true,
        message: "Consulta atualizada com sucesso.",
        data: appointment,
      });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await new GetAppointment(
        appointmentRepository,
      ).execute(req.params.id as string);
      if (req.userRoleId === ROLE_DOCTOR) {
        if (existing.userId !== req.userId) {
          throw new NotFoundError("Consulta");
        }
      }

      await new DeleteAppointment(appointmentRepository).execute(
        req.params.id as string,
      );
      sseManager.broadcast("appointment_deleted", { id: req.params.id }, existing.userId);
      auditService.delete(req, "APPOINTMENT", req.params.id);
      res
        .status(200)
        .json({ success: true, message: "Consulta deletada com sucesso." });
    } catch (err) {
      next(err);
    }
  }

  async sendWhatsApp(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { telefone, channels } = req.body as SendWhatsAppDTO;
      const { id } = req.params as { id: string };

      // Verify appointment exists
      const appointment = await new GetAppointment(
        appointmentRepository,
      ).execute(id);
      if (req.userRoleId === ROLE_DOCTOR && appointment.userId !== req.userId) {
        throw new NotFoundError("Consulta");
      }

      auditService.export(req, "APPOINTMENT", id);

      if (process.env.VERCEL === "1") {
        // Vercel: send immediately (no Redis available for BullMQ)
        await sendNotification({
          appointmentId: id,
          telefone,
          channels,
        });

        res.status(200).json({
          success: true,
          message: "Notificação enviada com sucesso.",
          data: { channels },
        });
      } else {
        // PostgreSQL is the source of truth; the local dispatcher publishes
        // each channel independently to BullMQ after this transaction commits.
        const requestKey =
          req.get("idempotency-key") ??
          req.get("x-idempotency-key") ??
          appointment.updatedAt;
        const requests = await prisma.$transaction(
          channels.map((channel) => {
            const idempotencyKey = createHash("sha256")
              .update(`${id}:${telefone}:${channel}:${requestKey}`)
              .digest("hex");

            return prisma.notificationOutbox.upsert({
              where: { idempotencyKey },
              create: {
                appointmentId: id,
                idempotencyKey,
                telefone,
                channel,
              },
              update: {},
            });
          }),
        );

        res.status(202).json({
          success: true,
          message: "Notificação registrada para envio.",
          data: {
            jobId: `notification-${requests[0].id}`,
            requestIds: requests.map(({ id: requestId }) => requestId),
            channels,
          },
        });
      }
    } catch (err) {
      next(err);
    }
  }

  subscribe(req: Request, res: Response): void {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    sseManager.addClient(res, req.userId, req.userRoleId);

    // Ping inicial para confirmar conexão
    res.write("event: connected\ndata: {}\n\n");

    req.on("close", () => {
      sseManager.removeClient(res);
    });
  }

  async getAppointmentUser(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const parsed = ListByPartyQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new DomainError(parsed.error.errors[0].message, 400);
      }

      // Médico só pode listar as próprias consultas
      const targetUserId =
        req.userRoleId === ROLE_DOCTOR
          ? req.userId
          : (req.params.userId as string);

      const appointments = await new ListAppointmentsByUser(
        appointmentRepository,
      ).execute(targetUserId, parsed.data as ListByPartyQuery);
      res.status(200).json({ success: true, data: appointments });
    } catch (err) {
      next(err);
    }
  }
}
