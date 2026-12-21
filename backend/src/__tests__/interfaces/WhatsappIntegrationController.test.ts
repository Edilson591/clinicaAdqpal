import type { NextFunction, Request, Response } from "express";
import type { AuditService } from "../../application/services/AuditService";
import type { WhatsappConnectionService } from "../../application/services/WhatsappConnectionService";
import { WhatsappIntegrationController } from "../../interfaces/controllers/WhatsappIntegrationController";

describe("WhatsappIntegrationController", () => {
  const reconcile = jest.fn();
  const connect = jest.fn();
  const disconnect = jest.fn();
  const fromRequest = jest.fn();
  const service = { reconcile, connect, disconnect } as unknown as WhatsappConnectionService;
  const audit = { fromRequest } as unknown as AuditService;
  const next = jest.fn() as NextFunction;

  beforeEach(() => jest.clearAllMocks());

  it("returns only normalized operational status and timestamp", async () => {
    reconcile.mockResolvedValue({
      status: "UNAVAILABLE",
      instanceName: "secret-instance",
      account: { maskedNumber: "***1234" },
      checkedAt: "2026-12-21T12:00:00.000Z",
    });
    const { req, res, json } = mocks();
    await new WhatsappIntegrationController(service, audit).operationalStatus(req, res, next);
    expect(json).toHaveBeenCalledWith({
      success: true,
      data: { status: "UNKNOWN", checkedAt: "2026-12-21T12:00:00.000Z" },
    });
  });

  it("marks QR-bearing connect responses as no-store and audits sanitized state", async () => {
    connect.mockResolvedValue({
      status: "CONNECTING",
      instanceName: "clinica",
      account: null,
      checkedAt: "2026-12-21T12:00:00.000Z",
      qrCode: "data:image/png;base64,qr-data",
    });
    fromRequest.mockResolvedValue(undefined);
    const { req, res, set, json } = mocks();
    await new WhatsappIntegrationController(service, audit).connect(req, res, next);
    expect(set).toHaveBeenCalledWith("Cache-Control", "no-store");
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    expect(fromRequest).toHaveBeenCalledWith(req, "UPDATE", "SYSTEM", {
      entityId: "whatsapp-evolution",
      after: { operation: "connect", status: "CONNECTING" },
    });
    expect(JSON.stringify(fromRequest.mock.calls)).not.toContain("qr-data");
  });
});

function mocks() {
  const req = { userId: "admin" } as Request;
  const json = jest.fn();
  const set = jest.fn();
  const res = { json, set } as unknown as Response;
  json.mockReturnValue(res);
  set.mockReturnValue(res);
  return { req, res, json, set };
}
