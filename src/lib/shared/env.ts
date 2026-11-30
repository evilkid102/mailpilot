/**
 * Reads a required environment variable and fails fast with an actionable message.
 * Never include the variable's value in errors or logs.
 */
export function requireEnv(
  name: string,
  source: Record<string, string | undefined> = process.env,
): string {
  const value = source[name]
  if (value === undefined || value.trim() === '') {
    throw new Error(
      `Missing required environment variable ${name}. Add it to .env.local (see .env.example).`,
    )
  }
  return value
}

export function optionalEnv(
  name: string,
  source: Record<string, string | undefined> = process.env,
): string | undefined {
  const value = source[name]
  return value && value.trim() !== '' ? value : undefined
}
