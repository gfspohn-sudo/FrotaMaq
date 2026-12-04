import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import type { Manutencao } from '@/types/database'
import {
  TIPO_MANUTENCAO_LABELS,
  METODO_PAGAMENTO_LABELS,
  STATUS_MANUTENCAO_LABELS,
  URGENCY_LABELS,
  URGENCY_TEXT,
} from '@/types/database'
import {
  getMaintenanceUrgency,
  getVehicleName,
  formatCurrency,
  formatDateTime,
  formatDate,
} from '@/lib/maintenanceStatus'
import { parseMaintenanceValor } from '@/lib/financialUtils'
import {
  getManutencaoData,
  getManutencaoFormaPagamento,
  getManutencaoLocal,
  getManutencaoProximaData,
  getManutencaoStatus,
  getManutencaoValor,
  isManutencaoAtiva,
  normalizeTipoManutencao,
} from '@/lib/dbCompat'
import { ManutencaoMapper } from '@/infrastructure/mappers/ManutencaoMapper'
import { ImageThumbnailGallery } from '@/components/ImageAttachmentField'

interface MaintenanceDetailModalProps {
  manutencao: Manutencao | null
  onClose: () => void
  veiculoKm?: number
  canConcluir?: boolean
  onConcluir?: (id: string) => Promise<void>
  concluindo?: boolean
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <span className="text-xs font-medium uppercase tracking-wide text-fg-muted">{label}</span>
      <span className="text-sm text-fg sm:text-right">{value}</span>
    </div>
  )
}

function formatFormaPagamento(m: Manutencao): string {
  const raw = getManutencaoFormaPagamento(m)
  if (!raw) return '—'
  const normalized = ManutencaoMapper.normalizeFormaPagamento(raw)
  if (normalized) return METODO_PAGAMENTO_LABELS[normalized]
  return raw
}

export function MaintenanceDetailModal({
  manutencao,
  onClose,
  veiculoKm,
  canConcluir = false,
  onConcluir,
  concluindo = false,
}: MaintenanceDetailModalProps) {
  if (!manutencao) return null

  const urgency = getMaintenanceUrgency(manutencao, veiculoKm)
  const tipo = normalizeTipoManutencao(manutencao.tipo_normalizado ?? manutencao.tipo)
  const dataRef = getManutencaoData(manutencao)
  const valorRef = getManutencaoValor(manutencao)
  const status = getManutencaoStatus(manutencao)
  const proximaData = getManutencaoProximaData(manutencao)
  const showConcluir = canConcluir && onConcluir && isManutencaoAtiva(status) && !manutencao.id.startsWith('veiculo-em-manutencao-')

  return (
    <Modal isOpen={!!manutencao} onClose={onClose} title="Detalhes da Manutenção">
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg bg-surface-muted px-3 py-2">
          <span className="text-sm font-medium text-fg">{manutencao.descricao}</span>
          <span className={`text-xs font-semibold ${URGENCY_TEXT[urgency]}`}>
            {URGENCY_LABELS[urgency]}
          </span>
        </div>

        <div className="space-y-3 divide-y divide-gray-100">
          <DetailRow label="Veículo" value={getVehicleName(manutencao)} />
          <DetailRow label="Tipo" value={TIPO_MANUTENCAO_LABELS[tipo]} />
          <DetailRow label="Data da manutenção" value={formatDateTime(dataRef)} />
          <DetailRow label="Status" value={STATUS_MANUTENCAO_LABELS[status]} />
          <DetailRow
            label="Valor Total"
            value={formatCurrency(parseMaintenanceValor(valorRef))}
          />
          <DetailRow
            label="Mão de obra"
            value={formatCurrency(manutencao.valor_mao_de_obra ?? 0)}
          />
          <DetailRow
            label="Peças"
            value={formatCurrency(manutencao.valor_pecas ?? 0)}
          />
          <DetailRow label="Km no serviço" value={manutencao.km_atual_veiculo != null ? `${manutencao.km_atual_veiculo.toLocaleString('pt-BR')} km` : '—'} />
          <DetailRow label="Próxima (km)" value={manutencao.proxima_manutencao_km != null ? `${manutencao.proxima_manutencao_km.toLocaleString('pt-BR')} km` : '—'} />
          <DetailRow label="Local / Oficina" value={getManutencaoLocal(manutencao) || '—'} />
          <DetailRow label="Forma de pagamento" value={formatFormaPagamento(manutencao)} />
          <DetailRow label="Responsável" value={manutencao.responsavel || '—'} />
          <DetailRow
            label="Data da próxima manutenção"
            value={proximaData ? formatDate(proximaData) : '—'}
          />
          {manutencao.observacao && (
            <DetailRow label="Observação" value={manutencao.observacao} />
          )}
        </div>

        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-fg-muted">Imagens anexadas</p>
          <ImageThumbnailGallery urls={manutencao.anexos} />
        </div>

        {(manutencao.pecas_trocadas?.length ?? 0) > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-fg-muted">Peças trocadas</p>
            <ul className="space-y-1 text-sm text-fg">
              {manutencao.pecas_trocadas!.map((peca, i) => (
                <li key={i} className="flex justify-between">
                  <span>{peca.quantidade}× {peca.descricao}</span>
                  <span>{formatCurrency(peca.quantidade * peca.valor_unitario)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {showConcluir && (
          <Button
            className="w-full"
            onClick={() => onConcluir!(manutencao.id)}
            disabled={concluindo}
          >
            {concluindo ? 'Concluindo...' : 'Concluir Manutenção'}
          </Button>
        )}
      </div>
    </Modal>
  )
}
