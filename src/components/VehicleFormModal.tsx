import { useEffect, useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { createVeiculo, updateVeiculo } from '@/services/vehicles'
import { useTenant } from '@/contexts/TenantContext'
import { useAuth } from '@/contexts/AuthContext'
import { usePermissions } from '@/hooks/usePermissions'
import { getEmpresas } from '@/services/empresas'
import { getVeiculoKm, getVeiculoMarca, getVeiculoModelo } from '@/lib/dbCompat'
import { formatErrorMessage } from '@/lib/formatError'
import type { Veiculo, StatusVeiculo, NovoVeiculo, Empresa } from '@/types/database'
import { STATUS_VEICULO_LABELS } from '@/types/database'
import { ImageAttachmentField } from '@/components/ImageAttachmentField'
import { mergeAttachments } from '@/lib/attachmentStore'

interface VehicleFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
  veiculo?: Veiculo | null
}

const emptyForm = {
  placa: '',
  modelo: '',
  marca: '',
  ano_modelo: '',
  ano_carroceria: '',
  km_atual: '',
  status: 'disponivel' as StatusVeiculo,
  empresa_id: '',
}

export function VehicleFormModal({ isOpen, onClose, onSuccess, veiculo }: VehicleFormModalProps) {
  const { profile } = useAuth()
  const { filterEmpresaId, isSuperAdminUser } = useTenant()
  const { isGestor } = usePermissions()
  const isEditing = Boolean(veiculo)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [empresas, setEmpresas] = useState<Empresa[]>([])
  const [form, setForm] = useState({ ...emptyForm, empresa_id: '' })
  const [fotos, setFotos] = useState<string[]>([])

  useEffect(() => {
    if (!isOpen) return

    if (isSuperAdminUser && !isEditing) {
      getEmpresas(profile).then(({ data }) => { if (data) setEmpresas(data) })
    }

    if (veiculo) {
      setForm({
        placa: veiculo.placa,
        modelo: getVeiculoModelo(veiculo),
        marca: getVeiculoMarca(veiculo),
        ano_modelo: String(veiculo.ano_modelo ?? veiculo.ano ?? ''),
        ano_carroceria: veiculo.ano_carroceria ? String(veiculo.ano_carroceria) : '',
        km_atual: String(getVeiculoKm(veiculo)),
        status: (veiculo.status as StatusVeiculo) ?? 'disponivel',
        empresa_id: veiculo.empresa_id ?? '',
      })
      setFotos(mergeAttachments('veiculo', veiculo.id, [veiculo.foto_url, ...(veiculo.fotos ?? [])]))
    } else {
      const defaultEmpresaId = isSuperAdminUser
        ? (filterEmpresaId ?? '')
        : (profile?.empresa_id ?? '')

      setForm({ ...emptyForm, empresa_id: defaultEmpresaId })
      setFotos([])
    }

    setError('')
  }, [isOpen, veiculo, filterEmpresaId, isSuperAdminUser, isEditing, profile?.empresa_id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    let empresaId: string | undefined

    if (isSuperAdminUser) {
      empresaId = form.empresa_id || filterEmpresaId || undefined
    } else if (isGestor) {
      empresaId = profile?.empresa_id ?? undefined
    } else {
      empresaId = profile?.empresa_id ?? undefined
    }

    if (!empresaId) {
      setError('Empresa não definida. Selecione uma empresa ou verifique seu perfil.')
      setLoading(false)
      return
    }

    const anoModelo = Number(form.ano_modelo)
    const payload: NovoVeiculo = {
      placa: form.placa.trim().toUpperCase(),
      modelo: form.modelo.trim(),
      marca: form.marca.trim(),
      ano: anoModelo,
      ano_modelo: anoModelo,
      ano_carroceria: form.ano_carroceria ? Number(form.ano_carroceria) : null,
      km_atual: Number(form.km_atual),
      status: form.status,
      empresa_id: empresaId,
      foto_url: fotos[0] ?? null,
      fotos,
    }

    const result = isEditing && veiculo
      ? await updateVeiculo(veiculo.id, payload, profile)
      : await createVeiculo(payload, profile)

    setLoading(false)

    if (result.error) {
      setError(formatErrorMessage(result.error))
      return
    }

    onSuccess?.()
    onClose()
  }

  const statusOptions = Object.entries(STATUS_VEICULO_LABELS).map(([value, label]) => ({
    value,
    label,
  }))

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar Veículo' : 'Cadastrar Veículo'}
      description={isEditing ? 'Atualize os dados cadastrais do veículo.' : 'Preencha os dados para incluir um veículo na frota.'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {isSuperAdminUser && !isEditing && empresas.length > 0 && (
          <Select
            label="Empresa (obrigatório)"
            value={form.empresa_id}
            onChange={e => setForm(prev => ({ ...prev, empresa_id: e.target.value }))}
            options={[
              { value: '', label: 'Selecione a empresa destino' },
              ...empresas.map(e => ({ value: e.id, label: e.nome })),
            ]}
            required
          />
        )}

        {isGestor && !isSuperAdminUser && !isEditing && (
          <p className="rounded-lg bg-surface-muted px-3 py-2 text-sm text-fg-muted">
            Veículo será vinculado automaticamente à sua empresa.
          </p>
        )}

        <Input
          label="Placa"
          placeholder="ABC-1D23"
          value={form.placa}
          onChange={e => setForm(prev => ({ ...prev, placa: e.target.value }))}
          required
        />
        <Input
          label="Modelo"
          placeholder="Gol 1.0, Hilux, Sprinter..."
          value={form.modelo}
          onChange={e => setForm(prev => ({ ...prev, modelo: e.target.value }))}
          required
        />
        <Input
          label="Marca"
          placeholder="Volkswagen, Toyota, Mercedes..."
          value={form.marca}
          onChange={e => setForm(prev => ({ ...prev, marca: e.target.value }))}
          required
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Ano do Modelo"
            type="number"
            min={1900}
            max={2100}
            placeholder="2022"
            value={form.ano_modelo}
            onChange={e => setForm(prev => ({ ...prev, ano_modelo: e.target.value }))}
            required
          />
          <Input
            label="Ano da Carroceria"
            type="number"
            min={1900}
            max={2100}
            placeholder="Opcional"
            value={form.ano_carroceria}
            onChange={e => setForm(prev => ({ ...prev, ano_carroceria: e.target.value }))}
          />
        </div>
        <Input
          label="Quilometragem Atual"
          type="number"
          min={0}
          placeholder="45000"
          value={form.km_atual}
          onChange={e => setForm(prev => ({ ...prev, km_atual: e.target.value }))}
          required
        />
        <Select
          label="Status inicial"
          value={form.status}
          onChange={e => setForm(prev => ({ ...prev, status: e.target.value as StatusVeiculo }))}
          options={statusOptions}
        />
        <ImageAttachmentField
          label="Fotos do veículo"
          hint="Painel, lateral ou avaria. O upload usa o Storage se o bucket existir; senão a miniatura fica comprimida no cadastro."
          values={fotos}
          onChange={setFotos}
          pathPrefix={`veiculos/${form.empresa_id || 'frota'}`}
        />
        {error && (
          <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" className="flex-1" loading={loading}>
            {loading ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Cadastrar'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
