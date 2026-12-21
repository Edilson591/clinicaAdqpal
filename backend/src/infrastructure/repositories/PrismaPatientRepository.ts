
import { Prisma, type PrismaClient } from "@prisma/client";
import type { IPatientRepository } from "../../domain/repositories/IPatientRepository";
import type {
  Patient,
  CreatePatientData,
  UpdatePatientData,
  PacientFilters,
} from "../../domain/entities/Patient";
import type { PaginationQuery } from "../../domain/shared/pagination";
import { ConflictError, DomainError } from "../../domain/errors/DomainError";
import { EncryptionService } from "../services/EncryptionService";

const crypto = new EncryptionService();

function logPatientError(operation: string, error: unknown, stage?: string): void {
  const details = { operation, ...(stage ? { stage } : {}) };
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    console.error("[Patients] Falha no repositório", { ...details, category: "DATABASE", code: error.code });
  } else if (error instanceof Prisma.PrismaClientInitializationError) {
    console.error("[Patients] Falha no repositório", { ...details, category: "DATABASE_CONNECTION" });
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    console.error("[Patients] Falha no repositório", { ...details, category: "DATABASE_VALIDATION" });
  } else {
    console.error("[Patients] Falha no repositório", { ...details, category: "PROCESSING" });
  }
}

function patientConflictMessage(error: unknown): string | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return null;
  }

  const target = error.meta?.target;
  const fields = Array.isArray(target) ? target.map(String) : [String(target ?? "")];
  if (fields.some((field) => field.includes("email"))) {
    return "Já existe um paciente com este e-mail.";
  }
  if (fields.some((field) => field.includes("cpf"))) {
    return "Já existe um paciente com este CPF.";
  }
  return "Já existe um paciente com estes dados.";
}

function toDomain(row: any): Patient {
  // support both snake_case (DB) and camelCase (already-mapped) shapes
  const get = (snake: string, camel: string) => row[snake] ?? row[camel];
  const readProtectedField = (field: string, value: string | null): string | null => {
    try {
      return crypto.decrypt(value);
    } catch (error) {
      console.error("[Patients] Falha ao ler campo protegido", { field });
      throw error;
    }
  };

  return {
    id: get("id", "id"),
    name: get("name", "name"),
    email: readProtectedField("email", get("email", "email") ?? null),
    phone: readProtectedField("phone", get("phone", "phone") ?? null),
    cpf: readProtectedField("cpf", get("cpf", "cpf") ?? null),
    registrationNumber: get("registration_number", "registrationNumber"),
    dateOfBirth: get("date_of_birth", "dateOfBirth") ?? null,
    gender: get("gender", "gender") ?? null,
    agreement: readProtectedField("agreement", get("agreement", "agreement") ?? null),
    street: readProtectedField("street", get("street", "street") ?? null),
    streetNumber: readProtectedField("streetNumber", get("street_number", "streetNumber") ?? null),
    city: readProtectedField("city", get("city", "city") ?? null),
    state: readProtectedField("state", get("state", "state") ?? null),
    zipCode: readProtectedField("zipCode", get("zip_code", "zipCode") ?? null),
    additionalInfo: readProtectedField("additionalInfo", get("additional_info", "additionalInfo") ?? null),
    createdAt: get("created_at", "createdAt"),
    updatedAt: get("updated_at", "updatedAt"),
  };
}

export class PrismaPatientRepository implements IPatientRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Patient | null> {
    try {
      const row = await this.prisma.patient.findUnique({ where: { id } });
      return row ? toDomain(row) : null;
    } catch (err) {
      throw new DomainError(`Erro ao buscar paciente: ${String(err)}`, 500);
    }
  }

  async findByCpf(cpf: string): Promise<Patient | null> {
    let stage = "prepare";
    try {
      const encryptedCpf = crypto.encrypt(cpf) ?? "";
      stage = "query";
      const row = await this.prisma.patient.findUnique({ where: { cpf: encryptedCpf } });
      stage = "result";
      return row ? toDomain(row) : null;
    } catch (err) {
      logPatientError("findByCpf", err, stage);
      throw new DomainError(`Erro ao buscar paciente: ${String(err)}`, 500);
    }
  }

  async findByEmail(email: string): Promise<Patient | null> {
    try {
      const row = await this.prisma.patient.findUnique({
        where: { email: crypto.encrypt(email) ?? "" },
      });
      return row ? toDomain(row) : null;
    } catch (err) {
      logPatientError("findByEmail", err);
      throw new DomainError(`Erro ao buscar paciente: ${String(err)}`, 500);
    }
  }

  private buildWhere(filters?: PacientFilters) {
    const where: Record<string, unknown> = {};
    if (filters?.search) {
      where.name = { contains: filters.search, mode: "insensitive" };
    }
    if (filters?.createdToday) {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      where.createdAt = { gte: start, lte: end };
    }
    return where;
  }

  async findAll(
    pagination?: PaginationQuery,
    filters?: PacientFilters,
  ): Promise<Patient[]> {
    try {
      const rows = await this.prisma.patient.findMany({
        where: this.buildWhere(filters),
        orderBy: { name: "asc" },
        ...(pagination && {
          skip: (pagination.page - 1) * pagination.limit,
          take: pagination.limit,
        }),
      });
      return rows.map(toDomain);
    } catch (err) {
      logPatientError("findAll", err);
      throw new DomainError(`Erro ao listar pacientes: ${String(err)}`, 500);
    }
  }

  async count(filters?: PacientFilters): Promise<number> {
    try {
      return await this.prisma.patient.count({ where: this.buildWhere(filters) });
    } catch (err) {
      logPatientError("count", err);
      throw new DomainError(`Erro ao contar pacientes: ${String(err)}`, 500);
    }
  }

  async create(data: CreatePatientData): Promise<Patient> {
    try {
      const row = await this.prisma.patient.create({
        data: {
          name: data.name,
          ...(data.registrationNumber && {
            registration_number: data.registrationNumber,
          }),
          email: crypto.encrypt(data.email ?? null),
          phone: crypto.encrypt(data.phone ?? null),
          cpf: crypto.encrypt(data.cpf ?? null),
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
          gender: data.gender,
          agreement: crypto.encrypt(data.agreement ?? null),
          street: crypto.encrypt(data.street ?? null),
          streetNumber: crypto.encrypt(data.streetNumber ?? null),
          city: crypto.encrypt(data.city ?? null),
          state: crypto.encrypt(data.state ?? null),
          zipCode: crypto.encrypt(data.zipCode ?? null),
          additionalInfo: crypto.encrypt(data.additionalInfo ?? null),
        },
      });
      return toDomain(row);
    } catch (err) {
      const conflictMessage = patientConflictMessage(err);
      if (conflictMessage) throw new ConflictError(conflictMessage);
      logPatientError("create", err);
      throw new DomainError(`Erro ao criar paciente: ${String(err)}`, 500);
    }
  }

  async update(id: string, data: UpdatePatientData): Promise<Patient> {
    try {
      const row = await this.prisma.patient.update({
        where: { id },
        data: {
          ...(data.name !== undefined && { name: data.name }),
          ...(data.email !== undefined && { email: crypto.encrypt(data.email) }),
          ...(data.phone !== undefined && { phone: crypto.encrypt(data.phone) }),
          ...(data.cpf !== undefined && { cpf: crypto.encrypt(data.cpf) }),
          ...(data.gender !== undefined && { gender: data.gender }),
          ...(data.agreement !== undefined && { agreement: crypto.encrypt(data.agreement) }),
          ...(data.street !== undefined && { street: crypto.encrypt(data.street) }),
          ...(data.streetNumber !== undefined && { streetNumber: crypto.encrypt(data.streetNumber) }),
          ...(data.city !== undefined && { city: crypto.encrypt(data.city) }),
          ...(data.state !== undefined && { state: crypto.encrypt(data.state) }),
          ...(data.zipCode !== undefined && { zipCode: crypto.encrypt(data.zipCode) }),
          ...(data.additionalInfo !== undefined && { additionalInfo: crypto.encrypt(data.additionalInfo) }),
          ...(data.dateOfBirth !== undefined && { dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null }),
          ...(data.registrationNumber !== undefined && {
            registration_number: data.registrationNumber,
          }),
        },
      });
      return toDomain(row);
    } catch (err) {
      const conflictMessage = patientConflictMessage(err);
      if (conflictMessage) throw new ConflictError(conflictMessage);
      logPatientError("update", err);
      throw new DomainError(`Erro ao atualizar paciente: ${String(err)}`, 500);
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.prisma.patient.delete({ where: { id } });
    } catch (err) {
      logPatientError("delete", err);
      throw new DomainError(`Erro ao deletar paciente: ${String(err)}`, 500);
    }
  }
}
