import type { Request, Response, NextFunction } from "express";
import { parsePagination } from "../../domain/shared/pagination";
import type {
  CreateMedicalRecordDTO,
  UpdateMedicalRecordDTO,
} from "../../application/dtos/MedicalRecordDTOs";
import { CreateMedicalRecord } from "../../application/use-cases/CreateMedicalRecord";
import {
  GetMedicalRecord,
  ListMedicalRecords,
  ListMedicalRecordsByPatient,
} from "../../application/use-cases/GetMedicalRecord";
import { UpdateMedicalRecord } from "../../application/use-cases/UpdateMedicalRecord";
import { DeleteMedicalRecord } from "../../application/use-cases/DeleteMedicalRecord";
import prisma from "../../infrastructure/database/prismaClient";
import { PrismaMedicalRecordRepository } from "../../infrastructure/repositories/PrismaMedicalRecordRepository";
import { PrismaAuditLogRepository } from "../../infrastructure/repositories/PrismaAuditLogRepository";
import { AuditService } from "../../application/services/AuditService";
import { getRedisClient } from "../../infrastructure/cache/RedisClient";
import { CacheMedicalRecord } from "../../infrastructure/cache/CacheMedicalRecord";
import { optionalRepositoryCache } from "../../infrastructure/cache/optionalRepositoryCache";
import type { IMedicalRecordRepository } from "../../domain/repositories/IMedicalRecordRepository";
import { NotFoundError } from "../../domain/errors/DomainError";

const auditService = new AuditService(new PrismaAuditLogRepository(prisma));

const medicalRecordRepository = optionalRepositoryCache<IMedicalRecordRepository>(
  new PrismaMedicalRecordRepository(prisma),
  (repository) => new CacheMedicalRecord(repository, getRedisClient()),
);
const ROLE_DOCTOR = 3;

async function assertClinicalAccess(req: Request, patientId: string): Promise<void> {
  if (req.userRoleId !== ROLE_DOCTOR) return;
  const linked = await prisma.appointment.findFirst({ where: { patientId, userId: req.userId }, select: { id: true } });
  if (!linked) throw new NotFoundError("Prontuário");
}
export class MedicalRecordController {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = req.body as CreateMedicalRecordDTO;
      await assertClinicalAccess(req, dto.patientId);
      const record = await new CreateMedicalRecord(
        medicalRecordRepository,
      ).execute(dto);
      auditService.create(req, "MEDICAL_RECORD", record.id);
      res.status(201).json({
        success: true,
        message: "Prontuário criado com sucesso.",
        data: record,
      });
    } catch (err) {
      next(err);
    }
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const search = req.query.search ? String(req.query.search) : undefined;
      const createdToday = req.query.createdToday === "true";

      const result = await new ListMedicalRecords(
        medicalRecordRepository,
      ).execute(pagination, {
        search,
        createdToday,
        ...(req.userRoleId === ROLE_DOCTOR ? { doctorId: req.userId } : {}),
      });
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
      const record = await new GetMedicalRecord(
        medicalRecordRepository,
      ).execute(req.params.id as string);
      await assertClinicalAccess(req, record.patientId);
      auditService.view(req, "MEDICAL_RECORD", record.id);
      res.status(200).json({ success: true, data: record });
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
      await assertClinicalAccess(req, req.params.patientId as string);
      const records = await new ListMedicalRecordsByPatient(
        medicalRecordRepository,
      ).execute(req.params.patientId as string);
      auditService.view(req, "MEDICAL_RECORD", req.params.patientId);
      res.status(200).json({ success: true, data: records });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = req.body as UpdateMedicalRecordDTO;

      const oldMedicalRecord = await medicalRecordRepository.findById(
        req.params.id as string,
      );
      if (!oldMedicalRecord) throw new NotFoundError("Prontuário");
      await assertClinicalAccess(req, oldMedicalRecord.patientId);
      const record = await new UpdateMedicalRecord(
        medicalRecordRepository,
      ).execute(req.params.id as string, dto);

      const oldMedical = oldMedicalRecord
        ? (({ patient, ...rest }) => rest)(oldMedicalRecord)
        : undefined;

      auditService.update(
        req,
        "MEDICAL_RECORD",
        record.id,
        oldMedical,
        record,
      );
      res.status(200).json({
        success: true,
        message: "Prontuário atualizado com sucesso.",
        data: record,
      });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await new DeleteMedicalRecord(medicalRecordRepository).execute(
        req.params.id as string,
      );
      auditService.delete(req, "MEDICAL_RECORD", req.params.id);
      res
        .status(200)
        .json({ success: true, message: "Prontuário deletado com sucesso." });
    } catch (err) {
      next(err);
    }
  }
}
