import { optionalRepositoryCache } from "../../infrastructure/cache/optionalRepositoryCache";

describe("optionalRepositoryCache", () => {
  it.each([
    [{ VERCEL: "1", REDIS_URL: "redis://unavailable.example:6379" }],
    [{ VERCEL: "1" }],
    [{}],
    [{ REDIS_URL: "  " }],
  ])("uses the database directly without starting Redis for %p", (env) => {
    const repository = { find: jest.fn().mockResolvedValue("database") };
    const createCache = jest.fn();
    const selected = optionalRepositoryCache(repository, createCache, env);

    expect(selected).toBe(repository);
    expect(createCache).not.toHaveBeenCalled();
    return expect(selected.find()).resolves.toBe("database");
  });

  it("retains the existing cache outside Vercel when Redis is configured", () => {
    const repository = { name: "database" };
    const cached = { name: "cached" };
    const createCache = jest.fn().mockReturnValue(cached);

    expect(optionalRepositoryCache(repository, createCache, { REDIS_URL: "redis://localhost:6379" })).toBe(cached);
    expect(createCache).toHaveBeenCalledWith(repository);
  });
});
