import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BarChart3, Download } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { MaintenanceCard } from '@/components/MaintenanceCard'
import { MaintenanceDetailModal } from '@/components/MaintenanceDetailModal'
import { useAuth } from '@/contexts/AuthContext'
import { usePermissions } from '@/hooks/usePermissions'
import { useDataRefresh } from '@/hooks/useDataRefresh'
import { getVeiculoReport } from '@/services/vehicleReports'
import { getVeiculoById } from '@/services/vehicles'
import { downloadVehicleReportCsv, downloadVehicleReportPdf } from '@/services/vehicleReportExport'
import { formatCurrency } from '@/lib/maintenanceStatus'
import { getVeiculoKm } from '@/lib/dbCompat'
import { describeVehicle } from '@/lib/vehicleSpecs'
import type { Manutencao, Veiculo } from '@/types/database'

export function VehicleReportPage() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const { canViewMaintenance } = usePermissions()
  const [veiculo, setVeiculo] = useState<Veiculo | null>(null)
  const [nomeExibicao, setNomeExibicao] = useState('')
  const [totalGeral, setTotalGeral] = useState(0)
  const [manutencoes, setManutencoes] = useState<Manutencao[]>([])
  const [selectedMaintenance, setSelectedMaintenance] = useState<Manutencao | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError('')

    const [reportRes, veiculoRes] = await Promise.all([
      getVeiculoReport(profile, id),
      getVeiculoById(id, profile),
    ])
    setLoading(false)

    if (reportRes.error) {
      setError(reportRes.error.message)
      return
    }

    if (veiculoRes.data) setVeiculo(veiculoRes.data)

    if (reportRes.data) {
      setNomeExibicao(reportRes.data.nomeExibicao)
      setTotalGeral(reportRes.data.totalGeral)
      setManutencoes(reportRes.data.manutencoes ?? [])
    }
  }, [id, profile])

  useEffect(() => { load() }, [load])
  useDataRefresh(load)

  function handleDownloadCsv() {
    if (!veiculo) return
    downloadVehicleReportCsv(veiculo, manutencoes)
  }

  function handleDownloadPdf() {
    if (!veiculo) return
    downloadVehicleReportPdf(veiculo, manutencoes)
  }

  const specs = veiculo ? describeVehicle(veiculo) : null

  return (
    <div>
      <Header title="Relatório do Veículo" />

      <div className="page-section">
        <Link to={`/veiculos/${id}`} className="inline-flex items-center gap-1 text-sm text-action">
          <ArrowLeft className="h-4 w-4" /> Voltar ao veículo
        </Link>

        {loading ? (
          <ListSkeleton rows={4} />
        ) : error ? (
          <Card>
            <p className="py-6 text-center text-sm text-danger">{error}</p>
          </Card>
        ) : (
          <>
            <Card className="text-center">
              <div className="mb-2 flex justify-center text-action">
                <BarChart3 className="h-6 w-6" />
              </div>
              <p className="text-sm text-fg-muted">{nomeExibicao}</p>
              <p className="mt-1 text-3xl font-bold text-fg">{formatCurrency(totalGeral)}</p>
              <p className="mt-1 text-xs text-fg-subtle">Valor total em manutenções</p>
            </Card>

            {specs && (
              <Card>
                <p className="text-xs font-medium uppercase text-fg-muted">Especificações do veículo</p>
                <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {specs.lines.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3 text-sm">
                      <dt className="text-fg-muted">{label}</dt>
                      <dd className="font-medium text-fg">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            )}

            {veiculo && (
              <div className="grid gap-2 sm:grid-cols-2">
                <Button className="w-full" onClick={handleDownloadPdf}>
                  <Download className="mr-2 h-4 w-4" />
                  Baixar PDF
                </Button>
                <Button variant="secondary" className="w-full" onClick={handleDownloadCsv}>
                  <Download className="mr-2 h-4 w-4" />
                  Baixar CSV
                </Button>
              </div>
            )}

            {canViewMaintenance && (
              <section>
                <h2 className="mb-3 text-sm font-semibold text-fg">
                  Manutenções ({manutencoes.length})
                </h2>
                {manutencoes.length === 0 ? (
                  <EmptyState
                    icon={BarChart3}
                    title="Nenhuma manutenção registrada"
                    description="Ainda não há serviços lançados para este veículo."
                  />
                ) : (
                  <div className="space-y-2">
                    {manutencoes.map(m => (
                      <MaintenanceCard
                        key={m.id}
                        manutencao={m}
                        onClick={() => setSelectedMaintenance(m)}
                        showFinancialDetails
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>

      <MaintenanceDetailModal
        manutencao={selectedMaintenance}
        onClose={() => setSelectedMaintenance(null)}
        veiculoKm={veiculo ? getVeiculoKm(veiculo) : undefined}
      />
    </div>
  )
}
