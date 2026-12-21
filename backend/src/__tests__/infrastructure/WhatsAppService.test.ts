import axios from "axios";
import { DomainError } from "../../domain/errors/DomainError";
import { WhatsAppService } from "../../infrastructure/services/WhatsAppService";

jest.mock("axios");

const mockedAxios = jest.mocked(axios);

describe("WhatsAppService", () => {
  beforeEach(() => {
    process.env.EVOLUTION_API_URL = "https://evolution.example.com";
    process.env.EVOLUTION_API_KEY = "test-api-key";
    process.env.EVOLUTION_INSTANCE = "clinica";
    mockedAxios.request.mockReset();
  });

  it.each([
    ["(82) 99999-1234", "5582999991234"],
    ["+55 (82) 99999-1234", "5582999991234"],
    ["082999991234", "5582999991234"],
  ])("normalizes Brazilian phone %s", (phone, expected) => {
    expect(WhatsAppService.normalizePhone(phone)).toBe(expected);
  });

  it("rejects an invalid phone before calling Evolution API", async () => {
    const service = new WhatsAppService();

    await expect(
      service.sendTextMessage({ number: "123", text: "Mensagem" }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(mockedAxios.request).not.toHaveBeenCalled();
  });

  it("sends the Evolution API 2.3 payload", async () => {
    mockedAxios.request.mockResolvedValue({ data: { key: { id: "message-1" } } });
    const service = new WhatsAppService();

    await service.sendTextMessage({
      number: "(82) 99999-1234",
      text: "Mensagem de teste",
    });

    expect(mockedAxios.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        baseURL: "https://evolution.example.com",
        url: "/message/sendText/clinica",
        data: {
        number: "5582999991234",
        text: "Mensagem de teste",
        delay: 1200,
        linkPreview: false,
        },
        headers: expect.objectContaining({ apikey: "test-api-key" }),
        timeout: 15_000,
      }),
    );
  });

  it("sanitizes provider failures", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation();
    mockedAxios.request.mockRejectedValue({
      response: { status: 500, data: { token: "secret", number: "5582999991234" } },
    });

    await expect(
      new WhatsAppService().sendTextMessage({ number: "(82) 99999-1234", text: "Mensagem" }),
    ).rejects.toMatchObject({ message: "Falha ao enviar mensagem WhatsApp.", statusCode: 502 });
    expect(consoleError).toHaveBeenCalledWith(
      "[WhatsApp] Falha sanitizada ao enviar mensagem pela Evolution API.",
    );
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("secret");
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("5582999991234");
    consoleError.mockRestore();
  });
});
