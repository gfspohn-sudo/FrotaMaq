import { describe, it, expect } from 'vitest'
import { VehicleReportExportService } from '@/domain/services/VehicleReportExportService'

describe('VehicleReportExportService', () => {
  it('gera CSV com cabeçalho e linhas estruturadas', () => {
    const csv = VehicleReportExportService.gerarCsv(
      [
        {
          modelo: 'Sprinter',
          placa: 'ABC-1234',
          marca: 'Mercedes',
          ano: '2022',
          combustivel: 'Diesel',
          kmAtual: '45.000 km',
          statusOperacional: 'Disponível',
          dataManutencao: '15/09/2026',
          tipo: 'Preventiva',
          descricao: 'Troca de óleo',
          pecasServicos: 'Óleo 5W30, filtro',
          local: 'Oficina Central',
          responsavel: 'João',
          custo: 450.5,
          status: 'Concluída',
        },
      ],
      {
        placa: 'ABC-1234',
        marca: 'Mercedes',
        modelo: 'Sprinter',
        ano: '2022',
        combustivel: 'Diesel',
        km: 45000,
        kmLabel: '45.000 km',
        status: 'Disponível',
        lines: [
          ['Placa', 'ABC-1234'],
          ['Marca', 'Mercedes'],
          ['Modelo', 'Sprinter'],
          ['Ano', '2022'],
          ['Tipo de combustível', 'Diesel'],
          ['Quilometragem atual', '45.000 km'],
          ['Status operacional', 'Disponível'],
        ],
        headline: 'ABC-1234 · Mercedes Sprinter · 2022 · Diesel · 45.000 km · Disponível',
        detailBlock: 'ABC-1234',
      },
    )

    expect(csv.startsWith('\uFEFFRelatório;Relatório do veículo')).toBe(true)
    expect(csv).toContain('Placa;Marca;Modelo;Ano;Tipo de combustível')
    expect(csv).toContain('Sprinter')
    expect(csv).toContain('ABC-1234')
    expect(csv).toContain('450,50')
    expect(csv).toContain('Troca de óleo')
    expect(csv).toContain('45.000 km')
  })

  it('gera nome de arquivo seguro a partir da placa', () => {
    const name = VehicleReportExportService.nomeArquivo('ABC-1234', 'csv')
    expect(name).toMatch(/^relatorio_ABC-1234_\d{4}-\d{2}-\d{2}\.csv$/)
  })
})
