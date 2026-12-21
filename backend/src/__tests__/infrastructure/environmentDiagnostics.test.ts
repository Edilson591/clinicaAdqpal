import { diagnoseEnvironment } from "../../config/environmentDiagnostics";

describe("environment diagnostics", () => {
  it("reports missing or invalid configuration without exposing values", () => {
    const secret = "private-value-that-must-not-appear";
    const issues = diagnoseEnvironment({
      NODE_ENV: "production",
      JWT_SECRET: secret,
      ENCRYPTION_KEY: "short",
      EVOLUTION_API_URL: "not-a-url",
      EVOLUTION_API_KEY: secret,
      SMTP_HOST: "smtp.example.com",
      REDIS_URL: "incorrect",
    });
    expect(issues).toEqual(expect.arrayContaining([
      { variable: "DATABASE_URL", issue: "missing", feature: "database" },
      { variable: "IDENTITY_GATEWAY_URL", issue: "missing", feature: "authentication" },
      { variable: "ENCRYPTION_KEY", issue: "invalid", feature: "protected_data" },
      { variable: "EVOLUTION_INSTANCE", issue: "incomplete", feature: "whatsapp" },
      { variable: "EVOLUTION_API_URL", issue: "invalid", feature: "whatsapp" },
      { variable: "REDIS_URL", issue: "invalid", feature: "redis" },
    ]));
    expect(JSON.stringify(issues)).not.toContain(secret);
  });

  it("does not mark entirely unused optional integrations as incomplete", () => {
    const issues = diagnoseEnvironment({ DATABASE_URL: "postgresql://localhost/db", JWT_SECRET: "test" });
    expect(issues).toEqual([]);
  });
});
