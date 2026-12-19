import { afterEach, describe, expect, it, vi } from "vitest";
import { registerPublicInfoTool } from "../webmcp";

describe("ferramenta WebMCP pública", () => {
  afterEach(() => {
    Reflect.deleteProperty(window, "toolManager");
    Reflect.deleteProperty(navigator, "modelContext");
  });

  it("registra a ferramenta na API atual e retorna somente informações públicas", async () => {
    const registerTool = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window, "toolManager", { configurable: true, value: { registerTool } });
    registerPublicInfoTool();
    expect(registerTool).toHaveBeenCalledOnce();
    const tool = registerTool.mock.calls[0][0];
    expect(tool.naturalLanguageProperties.annotations.readOnlyHint).toBe(true);
    const result = await tool.execute();
    expect(result.website).toBe("https://adqpal.com.br/");
    expect(result.privacyEmail).toBe("privacidade@adqpal.com.br");
    expect(result).not.toHaveProperty("patients");
  });

  it("oferece compatibilidade com a API anterior do navegador", async () => {
    const registerTool = vi.fn();
    Object.defineProperty(navigator, "modelContext", { configurable: true, value: { registerTool } });
    registerPublicInfoTool();
    expect(registerTool).toHaveBeenCalledOnce();
    const tool = registerTool.mock.calls[0][0];
    expect(tool.inputSchema.type).toBe("object");
    const result = await tool.execute();
    expect(JSON.parse(result.content[0].text).contact).toBe("https://adqpal.com.br/contato.html");
  });

  it("não interfere em navegadores sem suporte", () => {
    expect(() => registerPublicInfoTool()).not.toThrow();
  });
});
