import { STATUS_VEICULO_LABELS, type Veiculo } from '@/types/database'
import { getVeiculoKm, getVeiculoMarca, getVeiculoModelo } from '@/lib/dbCompat'
import { COMBUSTIVEL_LABELS, resolveVehicleFuelType } from '@/utils/esgCalculator'

export interface VehicleSpecSummary {
  placa: string
  marca: string
  modelo: string
  ano: string
  combustivel: string
  km: number
  kmLabel: string
  status: string
  lines: Array<readonly [string, string]>
  headline: string
  detailBlock: string
}

export function getVeiculoAno(veiculo: Pick<Veiculo, 'ano' | 'ano_modelo'> | null | undefined): string {
  const ano = veiculo?.ano_modelo ?? veiculo?.ano
  return ano && ano > 0 ? String(ano) : '—'
}

export function formatKmLabel(km: number): string {
  return `${Math.round(km).toLocaleString('pt-BR')} km`
}

/** Especificações completas usadas em PDF/CSV e no cabeçalho filtrado por veículo. */
export function describeVehicle(veiculo: Veiculo | null | undefined): VehicleSpecSummary {
  const placa = veiculo?.placa?.trim() || '—'
  const marca = veiculo ? getVeiculoMarca(veiculo) : '—'
  const modelo = veiculo ? getVeiculoModelo(veiculo) : '—'
  const ano = getVeiculoAno(veiculo)
  const combustivel = veiculo ? COMBUSTIVEL_LABELS[resolveVehicleFuelType(veiculo)] : '—'
  const km = veiculo ? getVeiculoKm(veiculo) : 0
  const kmLabel = formatKmLabel(km)
  const status = veiculo ? STATUS_VEICULO_LABELS[veiculo.status] : '—'
  const lines: Array<readonly [string, string]> = [
    ['Placa', placa],
    ['Marca', marca],
    ['Modelo', modelo],
    ['Ano', ano],
    ['Tipo de combustível', combustivel],
    ['Quilometragem atual', kmLabel],
    ['Status operacional', status],
  ]
  const headline = `${placa} · ${marca} ${modelo} · ${ano} · ${combustivel} · ${kmLabel} · ${status}`
  const detailBlock = `${placa}\n${marca} ${modelo}\n${ano} · ${combustivel}\n${kmLabel} · ${status}`

  return {
    placa,
    marca,
    modelo,
    ano,
    combustivel,
    km,
    kmLabel,
    status,
    lines,
    headline,
    detailBlock,
  }
}
