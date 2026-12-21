import { z } from "zod";

export interface EvolutionConfig {
  apiUrl: string;
  apiKey: string;
  instance: string;
  environment: string;
}

export interface EvolutionWebhookConfig {
  currentSecret: string;
  previousSecret?: string;
}

const evolutionSchema = z.object({
  EVOLUTION_API_URL: z.string().trim().min(1),
  EVOLUTION_API_KEY: z.string().trim().min(1),
  EVOLUTION_INSTANCE: z.string().trim().min(1),
});

function normalizeApiUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      return null;
    }
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export function getEvolutionConfig(env: NodeJS.ProcessEnv = process.env): EvolutionConfig | null {
  const parsed = evolutionSchema.safeParse(env);
  if (!parsed.success) return null;

  const apiUrl = normalizeApiUrl(parsed.data.EVOLUTION_API_URL);
  if (!apiUrl) return null;

  const environment = (env.APP_ENVIRONMENT ?? env.VERCEL_ENV ?? env.NODE_ENV ?? "development").trim();
  return {
    apiUrl,
    apiKey: parsed.data.EVOLUTION_API_KEY,
    instance: parsed.data.EVOLUTION_INSTANCE,
    environment: environment || "development",
  };
}

export function requireEvolutionConfig(env: NodeJS.ProcessEnv = process.env): EvolutionConfig {
  const config = getEvolutionConfig(env);
  if (!config) {
    throw new Error("Configuração da Evolution API ausente ou inválida.");
  }
  return config;
}

export function getEvolutionWebhookConfig(
  env: NodeJS.ProcessEnv = process.env,
): EvolutionWebhookConfig | null {
  const currentSecret = env.EVOLUTION_WEBHOOK_SECRET?.trim();
  if (!currentSecret || currentSecret.length < 32) return null;
  const previousSecret = env.EVOLUTION_WEBHOOK_SECRET_PREVIOUS?.trim();
  return {
    currentSecret,
    ...(previousSecret && previousSecret.length >= 32 ? { previousSecret } : {}),
  };
}
