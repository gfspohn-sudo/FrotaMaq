import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.VITE_SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY
const DEMO_PASSWORD = 'BancaTCC2026'
const BANCA_PREFIX = '[BANCA]'
const TRANSLOG_SLUG = 'translog-cascavel'
const GABRIEL_EMPRESA_ID = 'c971017a-38cf-4885-aaf2-5052f1feff3b'
const GABRIEL_MOTORISTA_ID = '24d9cf04-b42b-42d9-9da0-514b7fcab353'

const NEW_USERS = [
  {
    email: 'gestor.translog@frotamaq.com',
    password: DEMO_PASSWORD,
    nome: 'Marina Costa',
    perfil: 'gestor',
    cargo: 'Gerente (Gestor)',
  },
  {
    email: 'mecanico.translog@frotamaq.com',
    password: DEMO_PASSWORD,
    nome: 'Roberto Alves',
    perfil: 'mecanico',
    cargo: 'Mecânico',
  },
  {
    email: 'motorista.translog@frotamaq.com',
    password: DEMO_PASSWORD,
    nome: 'Paulo Henrique Souza',
    perfil: 'motorista',
    cargo: 'Motorista',
  },
]

if (!supabaseUrl || !anonKey) {
  console.error('Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env')
  process.exit(1)
}

const adminAuth = createClient(supabaseUrl, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

function extractMissingColumn(message = '') {
  const match =
    message.match(/Could not find the '([^']+)' column/i)
    || message.match(/column ["']([^"']+)["'] can only be updated to DEFAULT/i)
    || message.match(/column ["']?([a-zA-Z_][\w]*)["']? does not exist/i)
  return match?.[1] ?? null
}

function isoDaysAgo(days, hour = 12) {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - days)
  d.setUTCHours(hour, 0, 0, 0)
  return d.toISOString()
}

function isoDaysFromNow(days) {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + days)
  d.setUTCHours(12, 0, 0, 0)
  return d.toISOString()
}

async function login(email, password) {
  const { data, error } = await adminAuth.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`Login ${email}: ${error.message}`)
  return data.session.access_token
}

function restHeaders(token, prefer = 'return=representation') {
  return {
    apikey: anonKey,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Prefer: prefer,
  }
}

async function rest(token, method, path, body) {
  let payload = body ? { ...body } : null
  for (let attempt = 0; attempt < 12; attempt++) {
    const response = await fetch(`${supabaseUrl}${path}`, {
      method,
      headers: restHeaders(token),
      body: payload ? JSON.stringify(payload) : undefined,
    })
    const text = await response.text()
    let json = null
    try {
      json = text ? JSON.parse(text) : null
    } catch {
      json = text
    }
    if (response.ok) return json
    const message = json?.message || text || `HTTP ${response.status}`
    const column = extractMissingColumn(message)
    if (payload && column && column in payload) {
      delete payload[column]
      continue
    }
    throw new Error(`${method} ${path} → ${message}`)
  }
  throw new Error(`${method} ${path} esgotou tentativas de colunas opcionais`)
}

async function ensureAuthUser(email, password, nome, perfil) {
  const { data: signUpData, error: signUpError } = await adminAuth.auth.signUp({
    email,
    password,
    options: { data: { nome, perfil } },
  })

  if (!signUpError && signUpData.user) return signUpData.user.id

  const { data: signInData, error: signInError } = await adminAuth.auth.signInWithPassword({
    email,
    password,
  })
  if (!signInError && signInData.user) return signInData.user.id

  throw new Error(`Não foi possível criar/entrar ${email}: ${signUpError?.message || signInError?.message}`)
}

async function upsertUsuario(token, user) {
  const existing = await rest(token, 'GET', `/rest/v1/usuarios?email=eq.${encodeURIComponent(user.email)}&select=id`)
  const row = {
    id: user.id,
    email: user.email,
    nome: user.nome,
    perfil: user.perfil,
    empresa_id: user.empresa_id,
  }
  if (Array.isArray(existing) && existing.length > 0) {
    await rest(token, 'PATCH', `/rest/v1/usuarios?id=eq.${user.id}`, {
      nome: user.nome,
      perfil: user.perfil,
      empresa_id: user.empresa_id,
    })
    return
  }
  try {
    await rest(token, 'POST', '/rest/v1/usuarios', row)
  } catch (error) {
    await rest(token, 'PATCH', `/rest/v1/usuarios?id=eq.${user.id}`, {
      nome: user.nome,
      perfil: user.perfil,
      empresa_id: user.empresa_id,
    })
    if (!String(error.message).includes('duplicate')) {
      console.warn(`  aviso usuarios ${user.email}: ${error.message}`)
    }
  }
}

async function deleteByPrefix(token, table, column, empresaId) {
  await rest(
    token,
    'DELETE',
    `/rest/v1/${table}?empresa_id=eq.${empresaId}&${column}=like.${encodeURIComponent(`${BANCA_PREFIX}*`)}`,
    null,
  )
}

function translogVehicles() {
  return [
    { placa: 'TLC-1A01', nome_exibicao: 'Volvo FH 540 Diesel', ano: 2022, km: 248400, status: 'DISPONIVEL', intervalo_km: 15000 },
    { placa: 'TLC-1A02', nome_exibicao: 'Scania R450 Diesel', ano: 2021, km: 196800, status: 'DISPONIVEL', intervalo_km: 15000 },
    { placa: 'TLC-2B10', nome_exibicao: 'Toyota Hilux SRX Diesel', ano: 2023, km: 62400, status: 'DISPONIVEL', intervalo_km: 10000 },
    { placa: 'TLC-2B11', nome_exibicao: 'Chevrolet S10 LTZ Gasolina', ano: 2024, km: 28150, status: 'DISPONIVEL', intervalo_km: 10000 },
    { placa: 'TLC-2B12', nome_exibicao: 'Fiat Strada Freedom Etanol', ano: 2022, km: 41200, status: 'DISPONIVEL', intervalo_km: 8000 },
    { placa: 'TLC-3E01', nome_exibicao: 'BYD Song Plus Elétrico', ano: 2025, km: 12880, status: 'DISPONIVEL', intervalo_km: 20000 },
    { placa: 'TLC-4M01', nome_exibicao: 'Caterpillar 320D Diesel', ano: 2019, km: 89000, status: 'EM_MANUTENCAO', intervalo_km: 5000 },
    { placa: 'TLC-1A03', nome_exibicao: 'Volkswagen Delivery 11.180 Diesel', ano: 2020, km: 97820, status: 'DISPONIVEL', intervalo_km: 10000 },
  ]
}

function gabrielFuelNames() {
  return {
    'ABC-1D23': 'Toyota Hilux SRX Diesel',
    'DEF-4A56': 'Mercedes-Benz Sprinter 415 Diesel',
    'GHI-3210': 'Fiat Fiorino Endurance Etanol',
    'JKL-8C90': 'Volvo FH 540 Diesel',
    'MNO-2E45': 'Scania R450 Diesel',
    'PQR-7F12': 'Volkswagen Constellation 24.280 Diesel',
    'STU-5G78': 'Chevrolet S10 LTZ Gasolina',
    'XYZ-9876': 'Ford Ranger XLT Diesel',
  }
}

async function seedVehicles(token, empresaId, specs) {
  const created = []
  for (const spec of specs) {
    const existing = await rest(
      token,
      'GET',
      `/rest/v1/veiculos?empresa_id=eq.${empresaId}&placa=eq.${encodeURIComponent(spec.placa)}&select=*`,
    )
    const payload = {
      empresa_id: empresaId,
      placa: spec.placa,
      nome_exibicao: spec.nome_exibicao,
      ano: spec.ano,
      ano_modelo: spec.ano,
      quilometragem_atual: spec.km,
      km_atual: spec.km,
      status: spec.status,
      intervalo_manutencao_km: spec.intervalo_km,
      intervalo_manutencao_dias: 180,
      tipo_combustivel: spec.nome_exibicao.toLowerCase().includes('elétr') || spec.nome_exibicao.toLowerCase().includes('eletr')
        ? 'eletrico'
        : spec.nome_exibicao.toLowerCase().includes('etanol')
          ? 'etanol'
          : spec.nome_exibicao.toLowerCase().includes('gasolina')
            ? 'gasolina'
            : 'diesel',
    }
    let row
    if (Array.isArray(existing) && existing[0]) {
      row = (await rest(token, 'PATCH', `/rest/v1/veiculos?id=eq.${existing[0].id}`, payload))[0]
    } else {
      row = (await rest(token, 'POST', '/rest/v1/veiculos', payload))[0]
    }
    created.push(row)
    console.log(`  veículo ${row.placa} · ${row.nome_exibicao} · ${row.status}`)
  }
  return created
}

function tripPlan(vehicles, motoristaId, empresaId) {
  const destinosConcluidos = [
    ['Cascavel → Toledo (BR-467)', 92],
    ['Cascavel → Foz do Iguaçu', 280],
    ['Obra Norte — Canteiro 3', 164],
    ['Cascavel → Marechal Cândido Rondon', 110],
    ['Entrega Frigorífico Oeste', 78],
    ['Cascavel → Guaíra', 246],
    ['Canteiro Transoeste', 134],
    ['Cascavel → Medianeira', 156],
    ['Coleta grãos — Céu Azul', 88],
    ['Cascavel → Corbélia', 64],
    ['Linha de silos — Santa Tereza', 198],
    ['Cascavel → Palotina', 172],
    ['Retorno oficina pesada', 54],
    ['Cascavel → Assis Chateaubriand', 140],
  ]

  const concluidas = destinosConcluidos.map((item, index) => {
    const veiculo = vehicles[index % Math.max(vehicles.filter(v => v.status !== 'EM_MANUTENCAO').length, 1)]
    const disponiveis = vehicles.filter(v => v.status !== 'EM_MANUTENCAO')
    const chosen = disponiveis[index % disponiveis.length] || veiculo
    const kmIda = item[1]
    const kmInicial = Math.max(0, (chosen.quilometragem_atual ?? chosen.km_atual ?? 40000) - 8000 - index * 120)
    return {
      empresa_id: empresaId,
      veiculo_id: chosen.id,
      motorista_id: motoristaId,
      data_viagem: isoDaysAgo(index + 1, 11),
      destino: `${BANCA_PREFIX} ${item[0]}`,
      km_ida_volta: kmIda,
      km_inicial: kmInicial,
      km_final: kmInicial + kmIda,
      status: 'CONCLUIDA',
      observacao_gestor: null,
      motivo_recusa: null,
      data_resposta: isoDaysAgo(index, 18),
      data_fim: isoDaysAgo(index, 18),
      updated_at: isoDaysAgo(index, 18),
    }
  })

  const pendentesVeiculos = vehicles.filter(v => v.status === 'DISPONIVEL').slice(0, 2)
  const pendentes = [
    {
      destino: `${BANCA_PREFIX} Aprovar ao vivo — Cascavel → Cascavel Aeroporto`,
      km: 48,
      veiculo: pendentesVeiculos[0],
    },
    {
      destino: `${BANCA_PREFIX} Aprovar ao vivo — Entrega Maquinário Oeste`,
      km: 126,
      veiculo: pendentesVeiculos[1] || pendentesVeiculos[0],
    },
  ].filter(item => item.veiculo).map(item => ({
    empresa_id: empresaId,
    veiculo_id: item.veiculo.id,
    motorista_id: motoristaId,
    data_viagem: isoDaysFromNow(1),
    destino: item.destino,
    km_ida_volta: item.km,
    km_inicial: item.veiculo.quilometragem_atual ?? item.veiculo.km_atual ?? 0,
    km_final: null,
    status: 'PENDENTE',
    observacao_gestor: null,
    motivo_recusa: null,
    updated_at: new Date().toISOString(),
  }))

  return [...concluidas, ...pendentes]
}

function osPlan(vehicles, empresaId) {
  const cat = vehicles.find(v => /Caterpillar|EM_MANUTENCAO/i.test(`${v.nome_exibicao} ${v.status}`))
  const preventiva = vehicles.find(v => /Delivery|97820|Hilux/i.test(`${v.nome_exibicao} ${v.placa}`))
  const extra = vehicles.filter(v => v.id !== cat?.id).slice(0, 4)

  const rows = []
  if (cat) {
    rows.push({
      empresa_id: empresaId,
      veiculo_id: cat.id,
      descricao: `${BANCA_PREFIX} Corretiva — vazamento no sistema hidráulico`,
      valor_total: 4280,
      valor_mao_de_obra: 1800,
      valor_pecas: 2480,
      data_manutencao: isoDaysAgo(2),
      tipo: 'CORRETIVA',
      status: 'EM_ANDAMENTO',
      forma_pagamento: 'faturado',
      local_manutencao: 'Oficina Pesada TransLog Cascavel',
      responsavel: 'Roberto Alves',
      km_atual_veiculo: cat.quilometragem_atual ?? cat.km_atual,
      pecas_trocadas: [{ descricao: 'Mangueira hidráulica', quantidade: 2, valor_unitario: 1240 }],
      observacao: 'Máquina parada no pátio. Peças já em estoque.',
    })
  }

  if (preventiva) {
    const km = preventiva.quilometragem_atual ?? preventiva.km_atual ?? 97000
    rows.push({
      empresa_id: empresaId,
      veiculo_id: preventiva.id,
      descricao: `${BANCA_PREFIX} Preventiva — revisão 10.000 km (próxima em 180 km)`,
      valor_total: 1860,
      valor_mao_de_obra: 720,
      valor_pecas: 1140,
      data_manutencao: isoDaysAgo(18),
      data_proxima_manutencao: isoDaysFromNow(3),
      proxima_manutencao_km: km + 180,
      tipo: 'PREVENTIVA',
      status: 'CONCLUIDA',
      forma_pagamento: 'pix',
      local_manutencao: 'Concessionária VW Caminhões',
      responsavel: 'Roberto Alves',
      km_atual_veiculo: km - 9820,
      pecas_trocadas: [
        { descricao: 'Filtro de óleo', quantidade: 1, valor_unitario: 210 },
        { descricao: 'Óleo 15W40', quantidade: 4, valor_unitario: 180 },
      ],
      observacao: 'Alerta de preventiva deve aparecer no dashboard.',
    })
  }

  extra.forEach((veiculo, index) => {
    const km = veiculo.quilometragem_atual ?? veiculo.km_atual ?? 50000
    rows.push({
      empresa_id: empresaId,
      veiculo_id: veiculo.id,
      descricao: `${BANCA_PREFIX} ${index % 2 === 0 ? 'Preventiva' : 'Corretiva'} — ${index % 2 === 0 ? 'revisão de rotina' : 'freios e suspensão'}`,
      valor_total: 980 + index * 340,
      valor_mao_de_obra: 400,
      valor_pecas: 580 + index * 340,
      data_manutencao: isoDaysAgo(8 + index * 3),
      data_proxima_manutencao: isoDaysFromNow(60),
      proxima_manutencao_km: km + 8000,
      tipo: index % 2 === 0 ? 'PREVENTIVA' : 'CORRETIVA',
      status: 'CONCLUIDA',
      forma_pagamento: index % 2 === 0 ? 'pix' : 'boleto',
      local_manutencao: 'Oficina Central TransLog',
      responsavel: 'Roberto Alves',
      km_atual_veiculo: Math.max(0, km - 6000),
      pecas_trocadas: [{ descricao: 'Filtro de ar', quantidade: 1, valor_unitario: 190 }],
      observacao: 'Serviço concluído para a banca.',
    })
  })

  return rows
}

async function seedTripsAndOs(token, empresaId, vehicles, motoristaId) {
  await deleteByPrefix(token, 'reservas', 'destino', empresaId)
  await deleteByPrefix(token, 'manutencoes', 'descricao', empresaId)

  const trips = tripPlan(vehicles, motoristaId, empresaId)
  for (const trip of trips) {
    await rest(token, 'POST', '/rest/v1/reservas', trip)
  }
  console.log(`  ${trips.length} viagens (${trips.filter(t => t.status === 'CONCLUIDA').length} concluídas, ${trips.filter(t => t.status === 'PENDENTE').length} pendentes)`)

  const osRows = osPlan(vehicles, empresaId)
  for (const os of osRows) {
    await rest(token, 'POST', '/rest/v1/manutencoes', os)
  }
  console.log(`  ${osRows.length} ordens de serviço`)
}

async function enrichGabrielFleet(token) {
  const vehicles = await rest(
    token,
    'GET',
    `/rest/v1/veiculos?empresa_id=eq.${GABRIEL_EMPRESA_ID}&select=*`,
  )
  const names = gabrielFuelNames()
  for (const veiculo of vehicles ?? []) {
    const nome = names[veiculo.placa]
    if (!nome) continue
    await rest(token, 'PATCH', `/rest/v1/veiculos?id=eq.${veiculo.id}`, {
      nome_exibicao: nome,
      km_atual: veiculo.quilometragem_atual ?? veiculo.km_atual,
      quilometragem_atual: veiculo.quilometragem_atual ?? veiculo.km_atual,
    })
  }
  const refreshed = await rest(
    token,
    'GET',
    `/rest/v1/veiculos?empresa_id=eq.${GABRIEL_EMPRESA_ID}&select=*`,
  )
  await seedTripsAndOs(token, GABRIEL_EMPRESA_ID, refreshed ?? [], GABRIEL_MOTORISTA_ID)
}

async function cleanupProbe(token) {
  const probes = await rest(token, 'GET', '/rest/v1/empresas?slug=like.probe-co-*&select=id,slug')
  for (const empresa of probes ?? []) {
    await rest(token, 'DELETE', `/rest/v1/empresas?id=eq.${empresa.id}`, null)
    console.log(`  removida empresa temporária ${empresa.slug}`)
  }
}

async function main() {
  console.log('=== Seed banca FrotaMaq ===')
  const token = await login('admin@frotamaq.com', '123456')
  console.log('Admin autenticado')

  await cleanupProbe(token)

  let translog = (await rest(
    token,
    'GET',
    `/rest/v1/empresas?slug=eq.${TRANSLOG_SLUG}&select=*`,
  ))?.[0]

  if (!translog) {
    translog = (await rest(token, 'POST', '/rest/v1/empresas', {
      nome: 'TransLog Cascavel & Maquinário Ltda',
      slug: TRANSLOG_SLUG,
      cnpj: '47.812.336/0001-09',
    }))[0]
  } else {
    translog = (await rest(token, 'PATCH', `/rest/v1/empresas?id=eq.${translog.id}`, {
      nome: 'TransLog Cascavel & Maquinário Ltda',
      cnpj: '47.812.336/0001-09',
    }))[0]
  }
  console.log(`Empresa: ${translog.nome} (${translog.id})`)

  const createdUsers = []
  for (const user of NEW_USERS) {
    const id = await ensureAuthUser(user.email, user.password, user.nome, user.perfil)
    await upsertUsuario(token, { ...user, id, empresa_id: translog.id })
    createdUsers.push({ ...user, id })
    console.log(`  usuário ${user.cargo}: ${user.email}`)
  }

  const motorista = createdUsers.find(u => u.perfil === 'motorista')
  const vehicles = await seedVehicles(token, translog.id, translogVehicles())
  await seedTripsAndOs(token, translog.id, vehicles, motorista.id)

  console.log('\nEnriquecendo empresa Gabriel Felipe Spohn...')
  await enrichGabrielFleet(token)

  console.log('\n=== Contas da banca (TransLog) ===')
  for (const user of NEW_USERS) {
    console.log(`${user.cargo.padEnd(22)} ${user.email}  /  ${user.password}`)
  }
  console.log('\nSeed banca concluído.')
}

main().catch(error => {
  console.error('Falha no seed da banca:', error.message || error)
  process.exit(1)
})
