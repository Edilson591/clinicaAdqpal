/** Use the database directly in serverless production or when Redis is not configured. */
export function optionalRepositoryCache<T>(
  repository: T,
  createCache: (repository: T) => T,
  env: NodeJS.ProcessEnv = process.env,
): T {
  if (env.VERCEL === "1" || !env.REDIS_URL?.trim()) return repository;
  return createCache(repository);
}
