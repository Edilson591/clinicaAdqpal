import { randomBytes } from "crypto";
import { EncryptionService } from "../../infrastructure/services/EncryptionService";

describe("EncryptionService configuration", () => {
  const previousKey = process.env.ENCRYPTION_KEY;

  afterEach(() => {
    if (previousKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = previousKey;
  });

  it("can read data using the same temporary key", () => {
    process.env.ENCRYPTION_KEY = randomBytes(32).toString("hex");
    const service = new EncryptionService();
    const value = service.encrypt("test value");
    expect(value).not.toBe("test value");
    expect(service.decrypt(value)).toBe("test value");
  });

  it("cannot read data using a different key", () => {
    process.env.ENCRYPTION_KEY = randomBytes(32).toString("hex");
    const value = new EncryptionService().encrypt("test value");
    process.env.ENCRYPTION_KEY = randomBytes(32).toString("hex");
    expect(() => new EncryptionService().decrypt(value)).toThrow();
  });

  it("reads protected empty fields while still rejecting an invalid authentication tag", () => {
    process.env.ENCRYPTION_KEY = randomBytes(32).toString("hex");
    const service = new EncryptionService();
    const value = service.encrypt("");
    expect(service.decrypt(value)).toBe("");
    const parts = value!.split(".");
    parts[1] = randomBytes(16).toString("base64url");
    expect(() => service.decrypt(parts.join("."))).toThrow();
  });
});
