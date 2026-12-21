import { Prisma, type PrismaClient } from "@prisma/client";
import { ConflictError } from "../../domain/errors/DomainError";
import { PrismaPatientRepository } from "../../infrastructure/repositories/PrismaPatientRepository";
import { EncryptionService } from "../../infrastructure/services/EncryptionService";

describe("PrismaPatientRepository", () => {
  it("identifies a protected field failure without logging its value", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    const decrypt = jest.spyOn(EncryptionService.prototype, "decrypt").mockImplementation(() => {
      throw new Error("sensitive value");
    });
    try {
      const prisma = { patient: { findUnique: jest.fn().mockResolvedValue({ id: "patient", email: "protected value" }) } } as unknown as PrismaClient;
      await expect(new PrismaPatientRepository(prisma).findByCpf("12345678900")).rejects.toMatchObject({ statusCode: 500 });
      expect(log).toHaveBeenCalledWith("[Patients] Falha ao ler campo protegido", { field: "email" });
      expect(JSON.stringify(log.mock.calls)).not.toContain("protected value");
      expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive value");
    } finally {
      decrypt.mockRestore();
      log.mockRestore();
    }
  });

  it("identifies a CPF lookup failure without logging patient data", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const prisma = { patient: { findUnique: jest.fn().mockRejectedValue(new Error("sensitive value")) } } as unknown as PrismaClient;
      await expect(new PrismaPatientRepository(prisma).findByCpf("12345678900")).rejects.toMatchObject({ statusCode: 500 });
      expect(log).toHaveBeenCalledWith("[Patients] Falha no repositório", {
        operation: "findByCpf", stage: "query", category: "PROCESSING",
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain("12345678900");
      expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive value");
    } finally {
      log.mockRestore();
    }
  });

  it("logs only the database error category and code when listing patients fails", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const error = new Prisma.PrismaClientKnownRequestError("private patient data", {
        code: "P2021", clientVersion: "5.22.0",
      });
      const prisma = { patient: { findMany: jest.fn().mockRejectedValue(error) } } as unknown as PrismaClient;
      await expect(new PrismaPatientRepository(prisma).findAll()).rejects.toMatchObject({ statusCode: 500 });
      expect(log).toHaveBeenCalledWith("[Patients] Falha no repositório", {
        operation: "findAll", category: "DATABASE", code: "P2021",
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain("private patient data");
    } finally {
      log.mockRestore();
    }
  });

  it("lets PostgreSQL generate the registration number", async () => {
    const patient = {
      id: "pat-1",
      registration_number: "000007",
      name: "Maria Silva",
      email: null,
      phone: null,
      cpf: null,
      dateOfBirth: null,
      gender: "Feminino",
      agreement: "SUS",
      street: null,
      streetNumber: null,
      city: null,
      state: null,
      zipCode: null,
      additionalInfo: null,
      createdAt: new Date("2026-08-03T12:00:00Z"),
      updatedAt: new Date("2026-08-03T12:00:00Z"),
    };
    const create = jest.fn().mockResolvedValue(patient);
    const prisma = { patient: { create } } as unknown as PrismaClient;
    const repository = new PrismaPatientRepository(prisma);

    const result = await repository.create({
      name: "Maria Silva",
      gender: "Feminino",
      agreement: "SUS",
    });

    expect(create).toHaveBeenCalledWith({
      data: expect.not.objectContaining({ registration_number: expect.anything() }),
    });
    expect(result.registrationNumber).toBe("000007");
  });

  it("returns ConflictError when concurrent requests use the same email", async () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      "Unique constraint failed",
      {
        code: "P2002",
        clientVersion: "5.22.0",
        meta: { target: ["email"] },
      },
    );
    const prisma = {
      patient: { create: jest.fn().mockRejectedValue(error) },
    } as unknown as PrismaClient;
    const repository = new PrismaPatientRepository(prisma);

    const creation = repository.create({
      name: "Maria Silva",
      email: "maria@email.com",
      gender: "Feminino",
      agreement: "SUS",
    });

    await expect(creation).rejects.toBeInstanceOf(ConflictError);
    await expect(creation).rejects.toMatchObject({
      message: "Já existe um paciente com este e-mail.",
      statusCode: 409,
    });
  });
});
