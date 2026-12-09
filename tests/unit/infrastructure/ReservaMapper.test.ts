import { describe, expect, it } from 'vitest'
import { ReservaMapper } from '@/infrastructure/mappers/ReservaMapper'
import type { Reserva as ReservaDTO } from '@/types/database'

function baseRow(overrides: Partial<ReservaDTO> = {}): ReservaDTO {
  return {
    id: 'r1',
    empresa_id: 'e1',
    veiculo_id: 'v1',
    motorista_id: 'u1',
    data_viagem: '2026-12-09T12:00:00.000Z',
    destino: 'Cascavel',
    km_ida_volta: 80,
    status: 'CONCLUIDA',
    observacao_gestor: null,
    created_at: '2026-12-09T12:00:00.000Z',
    updated_at: '2026-12-09T12:00:00.000Z',
    ...overrides,
  }
}

describe('ReservaMapper aliases de schema live', () => {
  it('lê km_percorrida e data_resposta do banco live', () => {
    const reserva = ReservaMapper.toDomain(baseRow({
      km_inicial: 45000,
      km_final: 45120,
      km_percorrida: 120,
      data_resposta: '2026-12-09T18:00:00.000Z',
    }))
    expect(reserva.kmPercorrido).toBe(120)
    expect(reserva.dataFim).toBe('2026-12-09T18:00:00.000Z')
  })

  it('deriva km percorrido de km_final − km_inicial quando a gerada vem zerada', () => {
    const reserva = ReservaMapper.toDomain(baseRow({
      km_inicial: 1000,
      km_final: 1180,
      km_percorrida: 0,
    }))
    expect(reserva.kmPercorrido).toBe(180)
  })
})
