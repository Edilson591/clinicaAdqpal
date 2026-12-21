import type { IWhatsappConnectionStateRepository } from "../../domain/repositories/IWhatsappConnectionStateRepository";
import { WhatsappConnectionService } from "../../application/services/WhatsappConnectionService";
import type { EvolutionClient } from "../../infrastructure/services/EvolutionClient";

const config = {
  apiUrl: "https://evolution.example.com",
  apiKey: "secret",
  instance: "clinica",
  environment: "test",
};

describe("WhatsappConnectionService", () => {
  const save = jest.fn();
  const repository: IWhatsappConnectionStateRepository = { save };
  const client = {
    fetchInstance: jest.fn(),
    getConnectionState: jest.fn(),
    connect: jest.fn(),
    logout: jest.fn(),
  } as unknown as jest.Mocked<EvolutionClient>;

  beforeEach(() => {
    jest.clearAllMocks();
    save.mockResolvedValue(undefined);
  });

  function service(readConfig: () => typeof config | null = () => config) {
    return new WhatsappConnectionService(repository, readConfig, () => client);
  }

  it("returns NOT_CONFIGURED without provider or database access", async () => {
    await expect(service(() => null).reconcile()).resolves.toMatchObject({ status: "NOT_CONFIGURED" });
    expect(client.fetchInstance).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it("reconciles and persists only normalized state with a masked account", async () => {
    client.fetchInstance.mockResolvedValue({ instanceName: "clinica", ownerJid: "551199998888@s.whatsapp.net" });
    client.getConnectionState.mockResolvedValue("open");

    await expect(service().reconcile()).resolves.toMatchObject({
      status: "CONNECTED",
      account: { maskedNumber: "***8888" },
    });
    expect(save).toHaveBeenCalledWith(expect.objectContaining({
      environment: "test",
      instanceName: "clinica",
      status: "CONNECTED",
    }));
    expect(JSON.stringify(save.mock.calls)).not.toContain("ownerJid");
  });

  it("does not call connect when already connected", async () => {
    client.fetchInstance.mockResolvedValue({ instanceName: "clinica" });
    client.getConnectionState.mockResolvedValue("open");
    await expect(service().connect()).resolves.toMatchObject({ status: "CONNECTED", qrCode: null });
    expect(client.connect).not.toHaveBeenCalled();
  });

  it("connects the existing instance, preserves transient QR, and reconciles afterward", async () => {
    client.fetchInstance.mockResolvedValue({ instanceName: "clinica" });
    client.getConnectionState
      .mockResolvedValueOnce("close")
      .mockResolvedValueOnce("connecting");
    client.connect.mockResolvedValue({ state: "connecting", qrCode: "data:image/png;base64,abcdefghijklmnopqrstuvwxyz" });

    await expect(service().connect()).resolves.toMatchObject({
      status: "CONNECTING",
      qrCode: "data:image/png;base64,abcdefghijklmnopqrstuvwxyz",
    });
    expect(client.connect).toHaveBeenCalledTimes(1);
    expect(client.getConnectionState).toHaveBeenCalledTimes(2);
  });

  it("does not logout an already disconnected instance", async () => {
    client.fetchInstance.mockResolvedValue({ instanceName: "clinica" });
    client.getConnectionState.mockResolvedValue("close");
    await expect(service().disconnect()).resolves.toMatchObject({ status: "DISCONNECTED" });
    expect(client.logout).not.toHaveBeenCalled();
  });
});
