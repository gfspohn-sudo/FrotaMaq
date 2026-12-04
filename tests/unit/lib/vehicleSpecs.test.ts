import { describe, expect, it } from 'vitest'
import { describeVehicle } from '@/lib/vehicleSpecs'
import type { Veiculo } from '@/types/database'

function veiculo(overrides: Partial<Veiculo> = {}): Veiculo {
  return {
    id: 'veh-1',
    empresa_id: 'emp-1',
    nome_exibicao: 'Volvo FH 540',
    placa: 'ABC-1D23',
    marca: 'Volvo',
    modelo: 'FH 540',
    ano: 2024,
    ano_modelo: 2024,
    quilometragem_atual: 12_000,
    status: 'disponivel',
    tipo_combustivel: 'diesel',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('describeVehicle', () => {
  it('monta placa, marca, modelo, ano, combustível, km e status', () => {
    const specs = describeVehicle(veiculo())
    expect(specs.placa).toBe('ABC-1D23')
    expect(specs.marca).toBe('Volvo')
    expect(specs.modelo).toBe('FH 540')
    expect(specs.ano).toBe('2024')
    expect(specs.combustivel).toBe('Diesel')
    expect(specs.kmLabel).toBe('12.000 km')
    expect(specs.status).toBe('Disponível')
    expect(specs.headline).toContain('ABC-1D23')
    expect(specs.lines).toHaveLength(7)
  })

  it('usa fallbacks seguros quando o veículo não existe', () => {
    const specs = describeVehicle(undefined)
    expect(specs.placa).toBe('—')
    expect(specs.ano).toBe('—')
    expect(specs.kmLabel).toBe('0 km')
  })
})
