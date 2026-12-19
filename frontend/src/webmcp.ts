const publicInfo = {
  name: "Instituto ADQPAL",
  description: "Plataforma de gestão clínica destinada a profissionais de saúde e instituições médicas.",
  website: "https://adqpal.com.br/",
  about: "https://adqpal.com.br/sobre.html",
  contact: "https://adqpal.com.br/contato.html",
  privacyEmail: "privacidade@adqpal.com.br",
  terms: "https://adqpal.com.br/termos-de-uso",
};

const inputSchema = { type: "object", properties: {}, additionalProperties: false };
const description = "Retorna informações públicas sobre a plataforma ADQPAL e seus canais de contato e termos de uso.";

type LegacyModelContext = {
  registerTool: (tool: {
    name: string;
    description: string;
    inputSchema: typeof inputSchema;
    execute: () => Promise<{ content: { type: "text"; text: string }[] }>;
  }) => void;
};

type ToolManager = {
  registerTool: (tool: {
    name: string;
    execute: () => Promise<typeof publicInfo>;
    naturalLanguageProperties: {
      description: string;
      inputSchema: typeof inputSchema;
      outputSchema: { type: string; additionalProperties: boolean };
      annotations: { readOnlyHint: boolean };
    };
  }) => Promise<void>;
};

export function registerPublicInfoTool() {
  try {
    const manager = (window as Window & { toolManager?: ToolManager }).toolManager;
    if (manager?.registerTool) {
      void manager.registerTool({
        name: "adqpal_informacoes_publicas",
        execute: async () => publicInfo,
        naturalLanguageProperties: {
          description,
          inputSchema,
          outputSchema: { type: "object", additionalProperties: true },
          annotations: { readOnlyHint: true },
        },
      }).catch(() => { /* WebMCP availability depends on browser permissions. */ });
      return;
    }

    const context = (navigator as Navigator & { modelContext?: LegacyModelContext }).modelContext;
    if (context?.registerTool) {
      context.registerTool({
        name: "adqpal_informacoes_publicas",
        description,
        inputSchema,
        execute: async () => ({ content: [{ type: "text", text: JSON.stringify(publicInfo) }] }),
      });
    }
  } catch {
    // Browser-specific WebMCP failures must not prevent the application loading.
  }
}
