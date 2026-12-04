import {
  VehicleReportExportService,
  type VehicleReportExportRow,
} from '@/domain/services/VehicleReportExportService'
import { downloadPdfBlob, downloadTextFile } from '@/lib/downloadFile'
import { createExecutivePdf, pdfToBlob } from '@/lib/pdfExecutiveReport'
import { formatDate } from '@/lib/maintenanceStatus'
import { TIPO_MANUTENCAO_LABELS, STATUS_MANUTENCAO_LABELS } from '@/types/database'
import {
  getManutencaoData,
  getManutencaoLocal,
  getManutencaoProximaData,
  getManutencaoStatus,
  getManutencaoValor,
  normalizeTipoManutencao,
} from '@/lib/dbCompat'
import { describeVehicle } from '@/lib/vehicleSpecs'
import type { Manutencao, Veiculo } from '@/types/database'

export function buildVehicleReportRows(veiculo: Veiculo, manutencoes: Manutencao[]): VehicleReportExportRow[] {
  const specs = describeVehicle(veiculo)
  return manutencoes.map(m => {
    const tipo = normalizeTipoManutencao(m.tipo_normalizado ?? m.tipo)
    return {
      modelo: specs.modelo,
      placa: specs.placa,
      marca: specs.marca,
      ano: specs.ano,
      combustivel: specs.combustivel,
      kmAtual: specs.kmLabel,
      statusOperacional: specs.status,
      dataManutencao: formatDate(getManutencaoData(m)),
      tipo: TIPO_MANUTENCAO_LABELS[tipo],
      descricao: m.descricao,
      pecasServicos: getManutencaoProximaData(m) ?? m.descricao,
      local: getManutencaoLocal(m) ?? '',
      responsavel: m.responsavel ?? '',
      custo: getManutencaoValor(m),
      status: STATUS_MANUTENCAO_LABELS[getManutencaoStatus(m)],
    }
  })
}

export function downloadVehicleReportCsv(veiculo: Veiculo, manutencoes: Manutencao[]) {
  const specs = describeVehicle(veiculo)
  const rows = buildVehicleReportRows(veiculo, manutencoes)
  const csv = VehicleReportExportService.gerarCsv(rows, specs)
  const filename = VehicleReportExportService.nomeArquivo(veiculo.placa, 'csv')
  downloadTextFile(csv, filename)
}

export function downloadVehicleReportPdf(veiculo: Veiculo, manutencoes: Manutencao[]) {
  const specs = describeVehicle(veiculo)
  const rows = buildVehicleReportRows(veiculo, manutencoes)
  const doc = createExecutivePdf(
    {
      title: 'Relatório do Veículo',
      periodLabel: 'Histórico operacional',
      emittedAt: new Date(),
      userName: 'FrotaMaq',
      userRole: 'Relatório por veículo',
      tenantName: 'FrotaMaq',
      vehicleHeadline: specs.headline,
      vehicleSpecs: specs.lines,
    },
    {
      orientation: 'landscape',
      headers: ['Data', 'Tipo', 'Descrição', 'Peças/Serviços', 'Local', 'Custo', 'Status'],
      rows: rows.map(row => [
        row.dataManutencao,
        String(row.tipo),
        row.descricao,
        row.pecasServicos,
        row.local,
        row.custo.toFixed(2).replace('.', ','),
        row.status,
      ]),
      emptyMessage: 'Nenhuma manutenção registrada para este veículo.',
      kpis: specs.lines.slice(0, 4).map((line, index) => ({
        label: line[0],
        value: line[1],
        tone: index === 0 ? 'navy' : 'slate' as const,
      })),
    },
  )
  downloadPdfBlob(pdfToBlob(doc), VehicleReportExportService.nomeArquivo(veiculo.placa, 'pdf'))
}
