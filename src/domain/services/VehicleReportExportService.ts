import type { TipoManutencao } from '@/types/database'
import { toCsv, toCsvWithMeta } from '@/lib/csvFile'
import type { VehicleSpecSummary } from '@/lib/vehicleSpecs'

export interface VehicleReportExportRow {
  modelo: string
  placa: string
  marca: string
  ano: string
  combustivel: string
  kmAtual: string
  statusOperacional: string
  dataManutencao: string
  tipo: TipoManutencao | string
  descricao: string
  pecasServicos: string
  local: string
  responsavel: string
  custo: number
  status: string
}

const CSV_HEADERS = [
  'Placa',
  'Marca',
  'Modelo',
  'Ano',
  'Tipo de combustível',
  'Quilometragem atual',
  'Status operacional',
  'Data Manutenção',
  'Tipo',
  'Descrição',
  'Peças/Serviços',
  'Local/Oficina',
  'Responsável',
  'Custo (R$)',
  'Status',
] as const

/** Domain Service — gera conteúdo CSV do histórico operacional do veículo. */
export class VehicleReportExportService {
  static gerarCsv(rows: VehicleReportExportRow[], vehicle?: VehicleSpecSummary): string {
    const body = rows.map(row => [
      row.placa,
      row.marca,
      row.modelo,
      row.ano,
      row.combustivel,
      row.kmAtual,
      row.statusOperacional,
      row.dataManutencao,
      row.tipo,
      row.descricao,
      row.pecasServicos,
      row.local,
      row.responsavel,
      row.custo.toFixed(2).replace('.', ','),
      row.status,
    ])

    if (!vehicle) return toCsv(CSV_HEADERS, body)

    return toCsvWithMeta(
      [
        ['Relatório', 'Relatório do veículo'],
        ...vehicle.lines,
      ],
      CSV_HEADERS,
      body,
    )
  }

  static nomeArquivo(placa: string, ext: 'csv' | 'xlsx' | 'pdf' = 'csv'): string {
    const safePlaca = placa.replace(/[^a-zA-Z0-9-]/g, '_')
    const date = new Date().toISOString().slice(0, 10)
    return `relatorio_${safePlaca}_${date}.${ext}`
  }
}
