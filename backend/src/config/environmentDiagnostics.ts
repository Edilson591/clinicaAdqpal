export interface ConfigurationIssue {
  variable: string;
  issue: "missing" | "invalid" | "incomplete";
  feature: string;
}

/** Only reports names and categories; never returns environment values. */
export function diagnoseEnvironment(env: NodeJS.ProcessEnv): ConfigurationIssue[] {
  const issues: ConfigurationIssue[] = [];
  const present = (name: string) => Boolean(env[name]?.trim());
  const required = (name: string, feature: string) => {
    if (!present(name)) issues.push({ variable: name, issue: "missing", feature });
  };
  const url = (name: string, feature: string, protocols: string[]) => {
    if (!present(name)) return;
    try {
      if (!protocols.includes(new URL(env[name]!.trim()).protocol)) throw new Error();
    } catch {
      issues.push({ variable: name, issue: "invalid", feature });
    }
  };
  const group = (names: string[], feature: string) => {
    if (names.some(present)) {
      for (const name of names) if (!present(name)) issues.push({ variable: name, issue: "incomplete", feature });
    }
  };

  required("DATABASE_URL", "database");
  required("JWT_SECRET", "authentication");
  url("DATABASE_URL", "database", ["postgres:", "postgresql:"]);
  const production = env.NODE_ENV === "production" || env.VERCEL_ENV === "production";
  if (production) {
    required("IDENTITY_GATEWAY_URL", "authentication");
    if (!env.ENCRYPTION_KEY || env.ENCRYPTION_KEY.length < 32) {
      issues.push({ variable: "ENCRYPTION_KEY", issue: present("ENCRYPTION_KEY") ? "invalid" : "missing", feature: "protected_data" });
    }
  }
  url("IDENTITY_GATEWAY_URL", "authentication", ["http:", "https:"]);
  group(["EVOLUTION_API_URL", "EVOLUTION_API_KEY", "EVOLUTION_INSTANCE"], "whatsapp");
  url("EVOLUTION_API_URL", "whatsapp", ["http:", "https:"]);
  if (present("EVOLUTION_WEBHOOK_SECRET") && env.EVOLUTION_WEBHOOK_SECRET!.trim().length < 32) {
    issues.push({ variable: "EVOLUTION_WEBHOOK_SECRET", issue: "invalid", feature: "whatsapp_webhook" });
  }
  group(["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"], "email");
  if (present("SMTP_PORT") && (!/^\d+$/.test(env.SMTP_PORT!.trim()) || Number(env.SMTP_PORT) < 1 || Number(env.SMTP_PORT) > 65535)) {
    issues.push({ variable: "SMTP_PORT", issue: "invalid", feature: "email" });
  }
  group(["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"], "sms");
  url("REDIS_URL", "redis", ["redis:", "rediss:"]);
  return issues;
}

export function logEnvironmentDiagnostics(env: NodeJS.ProcessEnv = process.env): void {
  for (const issue of diagnoseEnvironment(env)) console.warn("[Config] Variável ausente ou inválida", issue);
}
