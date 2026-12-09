import type { Reserva as ReservaDTO } from '@/types/database'
import { Reserva } from '@/domain/entities/Reserva'

export class ReservaMapper {
  static toDomain(row: ReservaDTO): Reserva {
    return new Reserva({
      id: row.id,
      empresaId: row.empresa_id,
      veiculoId: row.veiculo_id,
      motoristaId: row.motorista_id,
      dataViagem: row.data_viagem,
      destino: row.destino,
      kmIdaVolta: row.km_ida_volta,
      kmInicial: row.km_inicial ?? null,
      kmFinal: row.km_final ?? null,
      kmPercorrido: resolveKmPercorrido(row),
      dataFim: row.data_fim ?? row.data_resposta ?? null,
      status: row.status,
      observacaoGestor: row.observacao_gestor,
      motivoRecusa: row.motivo_recusa ?? row.observacao_gestor,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      veiculoPlaca: row.veiculos?.placa,
      veiculoModelo: row.veiculos?.nome_exibicao ?? row.veiculos?.modelo,
      motoristaNome: row.usuarios?.nome,
    })
  }

  static toDomainList(rows: ReservaDTO[] | null): Reserva[] | null {
    if (!rows) return null
    return rows.map(ReservaMapper.toDomain)
  }

  static toDTOList(entities: Reserva[] | null): ReservaDTO[] | null {
    if (!entities) return null
    return entities.map(e => e.toDTO())
  }
}

function resolveKmPercorrido(row: ReservaDTO): number | null {
  if (row.km_percorrido != null && row.km_percorrido > 0) return row.km_percorrido
  if (row.km_percorrida != null && row.km_percorrida > 0) return row.km_percorrida
  if (row.km_final != null && row.km_inicial != null) {
    const delta = row.km_final - row.km_inicial
    return delta >= 0 ? delta : null
  }
  return row.km_percorrido ?? row.km_percorrida ?? null
}
