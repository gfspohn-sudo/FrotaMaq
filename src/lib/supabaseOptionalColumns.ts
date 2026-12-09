export function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  const message = `${error.code ?? ''} ${error.message ?? ''}`
  return /PGRST204|schema cache|does not exist|could not find the/i.test(message)
}

export function isGeneratedColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  const message = `${error.code ?? ''} ${error.message ?? ''}`
  return /generated column|updated to DEFAULT|428C9/i.test(message)
}

export function isUndefinedColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  const message = `${error.code ?? ''} ${error.message ?? ''}`
  return /42703|undefined_column/i.test(message)
}

export function isNonWritableColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  return isMissingColumnError(error) || isGeneratedColumnError(error)
}

/** Extrai o nome da coluna de erros PostgREST/Postgres de coluna ausente ou gerada. */
export function extractMissingColumn(error: { message?: string } | null | undefined): string | null {
  const message = error?.message ?? ''
  const match =
    message.match(/Could not find the '([^']+)' column/i)
    || message.match(/column ["']([^"']+)["'] of relation/i)
    || message.match(/column ["']?([a-zA-Z_][\w]*)["']? does not exist/i)
    || message.match(/column ["']([^"']+)["'] can only be updated to DEFAULT/i)
  return match?.[1] ?? null
}

export function omitKeys<T extends Record<string, unknown>>(payload: T, keys: readonly string[]): T {
  const next = { ...payload }
  for (const key of keys) delete next[key]
  return next
}

/**
 * Reexecuta insert/update omitindo colunas que o schema live não aceita
 * (ausentes no cache PostgREST ou geradas no PostgreSQL).
 */
export async function retryOmittingUnknownColumns<
  TData,
  TError extends { code?: string; message?: string } | null,
>(
  payload: Record<string, unknown>,
  run: (next: Record<string, unknown>) => PromiseLike<{ data: TData; error: TError }>,
): Promise<{ data: TData; error: TError }> {
  let current = { ...payload }
  let last = await run(current)

  for (let attempt = 0; attempt < 12; attempt++) {
    if (!last.error || !isNonWritableColumnError(last.error)) return last

    const column = extractMissingColumn(last.error)
    if (!column || !(column in current)) return last

    current = omitKeys(current, [column])
    last = await run(current)
  }

  return last
}
