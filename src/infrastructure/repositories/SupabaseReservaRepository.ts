import { supabase } from '@/lib/supabase'
import { runSupabaseQuery } from '@/lib/supabaseQuery'
import { isUndefinedColumnError, retryOmittingUnknownColumns } from '@/lib/supabaseOptionalColumns'
import type { IReservaRepository, ReservaListFilter } from '@/domain/repositories/IReservaRepository'
import type { Reserva as ReservaDTO, StatusReserva } from '@/types/database'
import { ReservaMapper } from '@/infrastructure/mappers/ReservaMapper'
import type { TenantFilter } from '@/domain/types/enums'

const RESERVA_SELECT = '*, veiculos(placa, nome_exibicao), usuarios(nome)'

export class SupabaseReservaRepository implements IReservaRepository {
  async findAll(filter?: ReservaListFilter) {
    return runSupabaseQuery('reservas.findAll', async () => {
      let query = supabase
        .from('reservas')
        .select(RESERVA_SELECT)
        .order('created_at', { ascending: false })

      if (filter?.empresaId) query = query.eq('empresa_id', filter.empresaId)
      if (filter?.status) query = query.eq('status', filter.status)
      if (filter?.motoristaId) query = query.eq('motorista_id', filter.motoristaId)
      if (filter?.veiculoId) query = query.eq('veiculo_id', filter.veiculoId)

      const { data, error } = await query
      return { data: ReservaMapper.toDomainList(data as ReservaDTO[] | null), error }
    })
  }

  async findById(id: string, empresaId?: string) {
    return runSupabaseQuery('reservas.findById', async () => {
      let query = supabase.from('reservas').select(RESERVA_SELECT).eq('id', id)
      if (empresaId) query = query.eq('empresa_id', empresaId)
      const { data, error } = await query.single()

      return {
        data: data ? ReservaMapper.toDomain(data as ReservaDTO) : null,
        error,
      }
    })
  }

  async create(input: {
    veiculo_id: string
    motorista_id: string
    empresa_id: string
    data_viagem: string
    destino: string
    km_ida_volta: number
    km_inicial?: number | null
  }) {
    return runSupabaseQuery('reservas.create', async () => {
      const payload: Record<string, unknown> = { ...input, status: 'PENDENTE' }
      const { data, error } = await retryOmittingUnknownColumns(payload, async next => {
        const result = await supabase.from('reservas').insert(next).select(RESERVA_SELECT).single()
        return { data: result.data, error: result.error }
      })

      return {
        data: data ? ReservaMapper.toDomain(data as ReservaDTO) : null,
        error,
      }
    })
  }

  async updateStatus(
    id: string,
    status: StatusReserva,
    observacaoGestor?: string | null,
    empresaId?: string,
    motivoRecusa?: string | null,
  ) {
    return runSupabaseQuery('reservas.updateStatus', async () => {
      const payload: Record<string, unknown> = {
        status,
        observacao_gestor: observacaoGestor ?? null,
        updated_at: new Date().toISOString(),
      }
      if (status === 'REJEITADO') {
        payload.motivo_recusa = motivoRecusa ?? observacaoGestor ?? null
      }
      if (status === 'APROVADO') {
        payload.motivo_recusa = null
      }

      const { data, error } = await retryOmittingUnknownColumns(payload, async next => {
        let query = supabase.from('reservas').update(next).eq('id', id)
        if (empresaId) query = query.eq('empresa_id', empresaId)
        const result = await query.select(RESERVA_SELECT).single()
        return { data: result.data, error: result.error }
      })

      return {
        data: data ? ReservaMapper.toDomain(data as ReservaDTO) : null,
        error,
      }
    })
  }

  async finalizarViagem(id: string, kmFinal: number, kmInicial?: number | null, empresaId?: string) {
    return runSupabaseQuery('reservas.finalizarViagem', async () => {
      const agora = new Date().toISOString()
      const payload: Record<string, unknown> = {
        km_final: kmFinal,
        status: 'CONCLUIDA',
        updated_at: agora,
        // Schema canônico (recreate) vs live (data_resposta). O retry omite o que não existir.
        data_fim: agora,
        data_resposta: agora,
      }
      if (kmInicial != null) payload.km_inicial = kmInicial
      // Não enviar km_percorrido/km_percorrida: no banco live km_percorrida é GENERATED
      // e km_percorrido não existe. O mapper deriva o valor na leitura.

      const runUpdate = async (next: Record<string, unknown>) => {
        let query = supabase.from('reservas').update(next).eq('id', id)
        if (empresaId) query = query.eq('empresa_id', empresaId)
        const result = await query.select(RESERVA_SELECT).single()
        return { data: result.data, error: result.error }
      }

      let { data, error } = await retryOmittingUnknownColumns(payload, runUpdate)

      // Trigger legado no live grava veiculos.updated_at (coluna inexistente) ao receber km_final.
      // Conclui a viagem sem km_final para a demo não quebrar; o KM do veículo já foi atualizado no use case.
      if (error && isUndefinedColumnError(error)) {
        ;({ data, error } = await retryOmittingUnknownColumns({
          status: 'CONCLUIDA',
          data_resposta: agora,
          data_fim: agora,
          updated_at: agora,
        }, runUpdate))
      }

      return {
        data: data ? ReservaMapper.toDomain(data as ReservaDTO) : null,
        error,
      }
    })
  }

  async findVeiculosComReservaAprovada(motoristaId: string) {
    return runSupabaseQuery('reservas.findVeiculosComReservaAprovada', async () => {
      const { data, error } = await supabase
        .from('reservas')
        .select('veiculo_id')
        .eq('motorista_id', motoristaId)
        .eq('status', 'APROVADO')

      if (error) return { data: null, error }

      const ids = [...new Set((data ?? []).map(r => r.veiculo_id as string))]
      return { data: ids, error: null }
    })
  }

  async findVeiculosEscopoMotorista(motoristaId: string) {
    return runSupabaseQuery('reservas.findVeiculosEscopoMotorista', async () => {
      const { data, error } = await supabase
        .from('reservas')
        .select('veiculo_id')
        .eq('motorista_id', motoristaId)
        .in('status', ['APROVADO', 'PENDENTE', 'CONCLUIDA'])

      if (error) return { data: null, error }

      const ids = [...new Set((data ?? []).map(r => r.veiculo_id as string))]
      return { data: ids, error: null }
    })
  }

  async countPendentes(filter?: TenantFilter) {
    return runSupabaseQuery('reservas.countPendentes', async () => {
      let query = supabase
        .from('reservas')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDENTE')

      if (filter?.empresaId) query = query.eq('empresa_id', filter.empresaId)

      const { count, error } = await query
      return { count: count ?? 0, error }
    })
  }
}
