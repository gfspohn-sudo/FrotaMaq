import { describe, expect, it } from 'vitest'
import {
  extractMissingColumn,
  isGeneratedColumnError,
  isMissingColumnError,
  isUndefinedColumnError,
  omitKeys,
  retryOmittingUnknownColumns,
} from '@/lib/supabaseOptionalColumns'

describe('supabaseOptionalColumns', () => {
  it('detecta PGRST204 de coluna ausente', () => {
    expect(isMissingColumnError({
      code: 'PGRST204',
      message: "Could not find the 'data_fim' column of 'reservas' in the schema cache",
    })).toBe(true)
    expect(extractMissingColumn({
      message: "Could not find the 'data_fim' column of 'reservas' in the schema cache",
    })).toBe('data_fim')
  })

  it('detecta coluna gerada (km_percorrida)', () => {
    const error = {
      code: '428C9',
      message: 'column "km_percorrida" can only be updated to DEFAULT',
    }
    expect(isGeneratedColumnError(error)).toBe(true)
    expect(extractMissingColumn(error)).toBe('km_percorrida')
  })

  it('detecta 42703 de coluna em outra tabela (trigger de veículo)', () => {
    expect(isUndefinedColumnError({
      code: '42703',
      message: 'column "updated_at" of relation "veiculos" does not exist',
    })).toBe(true)
  })

  it('omite a coluna apontada e reexecuta até passar', async () => {
    const attempts: Array<Record<string, unknown>> = []
    const result = await retryOmittingUnknownColumns(
      { km_final: 100, data_fim: 'x', km_percorrido: 10 },
      async next => {
        attempts.push({ ...next })
        if ('data_fim' in next) {
          return {
            data: null,
            error: { code: 'PGRST204', message: "Could not find the 'data_fim' column of 'reservas' in the schema cache" },
          }
        }
        if ('km_percorrido' in next) {
          return {
            data: null,
            error: { code: 'PGRST204', message: "Could not find the 'km_percorrido' column of 'reservas' in the schema cache" },
          }
        }
        return { data: { ok: true, payload: next }, error: null }
      },
    )

    expect(result.error).toBeNull()
    expect(result.data).toEqual({ ok: true, payload: { km_final: 100 } })
    expect(attempts).toHaveLength(3)
    expect(omitKeys({ a: 1, b: 2 }, ['b'])).toEqual({ a: 1 })
  })
})
