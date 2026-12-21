import axios from "axios";
import { getEvolutionConfig } from "../../config/evolution";
import { EvolutionClient, EvolutionClientError } from "../../infrastructure/services/EvolutionClient";

jest.mock("axios");
const requestMock = jest.mocked(axios).request;

const config = {
  apiUrl: "https://evolution.example.com",
  apiKey: "api-secret",
  instance: "clinica teste",
  environment: "test",
};

describe("EvolutionClient", () => {
  beforeEach(() => requestMock.mockReset());

  it("normalizes central configuration", () => {
    expect(getEvolutionConfig({
      EVOLUTION_API_URL: "https://evolution.example.com/",
      EVOLUTION_API_KEY: " key ",
      EVOLUTION_INSTANCE: " instance ",
      APP_ENVIRONMENT: "staging",
    })).toEqual({
      apiUrl: "https://evolution.example.com",
      apiKey: "key",
      instance: "instance",
      environment: "staging",
    });
  });

  it("uses the supported instanceName filter and safely filters the result", async () => {
    requestMock.mockResolvedValue({
      data: [
        { instance: { instanceName: "other" } },
        { instance: { instanceName: "clinica teste", connectionStatus: "open", ownerJid: "551199998888@s.whatsapp.net" } },
      ],
    });

    await expect(new EvolutionClient(config).fetchInstance()).resolves.toMatchObject({
      instanceName: "clinica teste",
      connectionStatus: "open",
    });
    expect(requestMock).toHaveBeenCalledWith(expect.objectContaining({
      url: "/instance/fetchInstances",
      params: { instanceName: "clinica teste" },
    }));
  });

  it("reads connection QR without exposing the rest of the provider body", async () => {
    requestMock.mockResolvedValue({ data: { count: 1, base64: "data:image/png;base64,abcdefghijklmnopqrstuvwxyz" } });
    await expect(new EvolutionClient(config).connect()).resolves.toEqual({
      state: "unknown",
      qrCode: "data:image/png;base64,abcdefghijklmnopqrstuvwxyz",
    });
    expect(requestMock).toHaveBeenCalledWith(expect.objectContaining({
      method: "GET",
      url: "/instance/connect/clinica%20teste",
    }));
  });

  it("rejects body-level provider errors even on HTTP 200", async () => {
    requestMock.mockResolvedValue({ data: { error: true, message: "contains provider internals" } });
    await expect(new EvolutionClient(config).getConnectionState()).rejects.toMatchObject({
      kind: "INVALID_RESPONSE",
      message: "Falha na comunicação com a Evolution API.",
    });
  });

  it("classifies authentication failures without provider details", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    requestMock.mockRejectedValue({ response: { status: 401, data: { apiKey: "api-secret" } } });
    await expect(new EvolutionClient(config).fetchInstance()).rejects.toMatchObject({
      kind: "UNAUTHORIZED",
    } satisfies Partial<EvolutionClientError>);
    expect(log).toHaveBeenCalledWith("[Evolution] Falha na requisição", {
      operation: "fetchInstances", kind: "UNAUTHORIZED", httpStatus: 401,
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("api-secret");
    log.mockRestore();
  });

  it("uses logout and never the instance delete endpoint", async () => {
    requestMock.mockResolvedValue({ data: { status: "SUCCESS", error: false } });
    await new EvolutionClient(config).logout();
    expect(requestMock).toHaveBeenCalledWith(expect.objectContaining({
      method: "DELETE",
      url: "/instance/logout/clinica%20teste",
    }));
    expect(JSON.stringify(requestMock.mock.calls)).not.toContain("/instance/delete");
  });
});
