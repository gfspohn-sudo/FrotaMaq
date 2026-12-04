export function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  const message = `${error.code ?? ''} ${error.message ?? ''}`
  return /PGRST204|schema cache|does not exist|could not find the/i.test(message)
}

export function omitKeys<T extends Record<string, unknown>>(payload: T, keys: readonly string[]): T {
  const next = { ...payload }
  for (const key of keys) delete next[key]
  return next
}
