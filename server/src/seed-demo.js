// Dados de demonstração: setores, gestores, checklists, equipamentos, inspeções, OS e planos
// preventivos, para apresentar o app e conferir o Dashboard e os Indicadores de Manutenção.
//
//   npm run seed-demo              cria (ou recria) os dados de demonstração
//   npm run seed-demo -- --remover apaga todos os dados de demonstração
//
// Tudo o que é criado aqui fica identificado: setores com "DEMO" no nome, ids começando com
// "demo-", checklists "DEMO-…" e OS "DEMO-OS-…". O script não mexe em cadastros reais, não cria
// usuários, não usa a numeração real das OS e não põe e-mails na fila (os gestores usam
// endereços @example.com, que não existem).
import { randomUUID } from 'node:crypto';
import { pool, closePool } from './config.js';

const FUSO = 'America/Sao_Paulo';
const SETORES = {
  MANUTENCAO: 'DEMO MANUTENÇÃO',
  OFICINA: 'DEMO OFICINA',
  SESMT: 'DEMO SEGURANÇA DO TRABALHO'
};
const NOMES_SETORES = Object.values(SETORES);

const agora = new Date();
const hojeTexto = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora);

/** Data (AAAA-MM-DD) a N dias de hoje, no fuso da empresa. */
function data(dias) {
  const [a, m, d] = hojeTexto.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Momento a N dias (e H horas) de agora, sem passar do instante atual. */
function momento(dias, horas = 0) {
  const valor = new Date(agora.getTime() + (dias * 24 + horas) * 3_600_000);
  return (valor > agora ? agora : valor).toISOString();
}

const evento = (dataIso, autor, tipo, descricao) => ({
  id: `evento-${randomUUID()}`, data: dataIso, autor, tipo, descricao
});

// ---------------------------------------------------------------- cadastros
const gestores = [
  { id: 'demo-gestor-manutencao', name: 'DEMO - CARLOS PEREIRA', area: SETORES.MANUTENCAO,
    email: 'carlos.pereira@example.com', whatsapp: '+55 11 90000-0001' },
  { id: 'demo-gestor-oficina', name: 'DEMO - MARIANA SOUZA', area: SETORES.OFICINA,
    email: 'mariana.souza@example.com', whatsapp: '+55 11 90000-0002' },
  { id: 'demo-gestor-sesmt', name: 'DEMO - ROBERTO ALVES', area: SETORES.SESMT,
    email: 'roberto.alves@example.com', whatsapp: '+55 11 90000-0003' }
];
const gestorDo = area => gestores.find(gestor => gestor.area === area);

const CONFORMIDADE = ['CONFORME', 'NÃO CONFORME', 'NÃO SE APLICA'];
const radio = (item, descricao, extra = {}) => ({
  item, descricao, tipoResposta: 'Radio', opcoes: CONFORMIDADE, opcoesNaoConformes: ['NÃO CONFORME'],
  obrigatorio: true, observacaoTipo: 'Texto Livre', ...extra
});
const numero = (item, descricao, limiteMinimo, limiteMaximo, unidade, extra = {}) => ({
  item, descricao, tipoResposta: 'Numero', limiteMinimo, limiteMaximo, unidade,
  obrigatorio: true, observacaoTipo: 'Texto Livre', ...extra
});
const secao = (item, descricao) => ({ item, descricao, opcoes: [], obrigatorio: false, observacaoTipo: null });

const checklists = [
  {
    code: 'DEMO-001', description: 'DEMO - INSPEÇÃO MENSAL DE EXTINTORES', area: SETORES.SESMT,
    kind: 'INSPECAO', goal: 4, signature: false,
    items: [
      secao('1', 'EXTINTORES'),
      radio('1.1', 'LACRE E PINO DE SEGURANÇA INTACTOS', { criticidade: 'ALTA' }),
      numero('1.2', 'PRESSÃO DO MANÔMETRO', 8, 12, 'KGF/CM²', { criticidade: 'ALTA' }),
      radio('1.3', 'SINALIZAÇÃO E ACESSO DESOBSTRUÍDOS', { criticidade: 'MEDIA' }),
      radio('1.4', 'VALIDADE DA RECARGA EM DIA', { criticidade: 'MEDIA' })
    ]
  },
  {
    code: 'DEMO-002', description: 'DEMO - PRÉ-USO DE EMPILHADEIRA', area: SETORES.OFICINA,
    kind: 'PRE_USO', goal: 20, signature: true,
    items: [
      secao('1', 'SEGURANÇA'),
      radio('1.1', 'FREIO DE SERVIÇO E DE ESTACIONAMENTO', { criticidade: 'CRITICA', bloqueiaEquipamento: true }),
      radio('1.2', 'CINTO DE SEGURANÇA', { criticidade: 'CRITICA', bloqueiaEquipamento: true }),
      radio('1.3', 'BUZINA E ALARME DE RÉ', { criticidade: 'ALTA', bloqueiaEquipamento: true }),
      secao('2', 'CONDIÇÕES GERAIS'),
      radio('2.1', 'VAZAMENTOS DE ÓLEO HIDRÁULICO', { criticidade: 'ALTA', bloqueiaEquipamento: true }),
      numero('2.2', 'CARGA DA BATERIA', 20, 100, '%', { criticidade: 'MEDIA' }),
      radio('2.3', 'PNEUS E RODAS', { criticidade: 'MEDIA' })
    ]
  },
  {
    code: 'DEMO-003', description: 'DEMO - RONDA DE MANUTENÇÃO DA CASA DE MÁQUINAS', area: SETORES.MANUTENCAO,
    kind: 'INSPECAO', goal: 8, signature: false,
    items: [
      secao('1', 'COMPRESSOR'),
      numero('1.1', 'PRESSÃO DE TRABALHO', 6, 9, 'BAR', { criticidade: 'ALTA' }),
      numero('1.2', 'TEMPERATURA DO ÓLEO', 60, 95, '°C', { criticidade: 'ALTA' }),
      radio('1.3', 'DRENO AUTOMÁTICO FUNCIONANDO', { criticidade: 'BAIXA' }),
      secao('2', 'GERADOR'),
      radio('2.1', 'NÍVEL DE COMBUSTÍVEL ACIMA DE 1/2', { criticidade: 'MEDIA' }),
      radio('2.2', 'PAINEL SEM ALARMES', { criticidade: 'ALTA' })
    ]
  },
  {
    code: 'DEMO-004', description: 'DEMO - PRÉ-USO DE PLATAFORMA ELEVATÓRIA', area: SETORES.MANUTENCAO,
    kind: 'PRE_USO', goal: 0, signature: true,
    items: [
      radio('1', 'GUARDA-CORPO E PORTÃO TRAVADOS', { criticidade: 'CRITICA', bloqueiaEquipamento: true }),
      radio('2', 'BOTÃO DE EMERGÊNCIA', { criticidade: 'CRITICA', bloqueiaEquipamento: true }),
      radio('3', 'CABOS E MANGUEIRAS SEM DANOS', { criticidade: 'ALTA', bloqueiaEquipamento: true }),
      numero('4', 'CARGA DA BATERIA', 30, 100, '%', { criticidade: 'MEDIA' })
    ]
  }
];

const equipamentos = [
  { id: 'demo-eq-emp-01', tag: 'DEMO-EMP-01', description: 'EMPILHADEIRA ELÉTRICA 2,5 T', area: SETORES.OFICINA,
    location: 'EXPEDIÇÃO', model: 'DEMO MODELO E25', serial: 'DEMO-SN-1001', checklist: 'DEMO-002' },
  { id: 'demo-eq-emp-02', tag: 'DEMO-EMP-02', description: 'EMPILHADEIRA A GÁS 3,0 T', area: SETORES.OFICINA,
    location: 'ARMAZÉM 2', model: 'DEMO MODELO G30', serial: 'DEMO-SN-1002', checklist: 'DEMO-002' },
  { id: 'demo-eq-plt-01', tag: 'DEMO-PLT-01', description: 'PLATAFORMA ELEVATÓRIA TESOURA 8 M', area: SETORES.MANUTENCAO,
    location: 'PAVILHÃO A', model: 'DEMO TESOURA 8', serial: 'DEMO-SN-2001', checklist: 'DEMO-004' },
  { id: 'demo-eq-cmp-01', tag: 'DEMO-CMP-01', description: 'COMPRESSOR DE PARAFUSO 40 HP', area: SETORES.MANUTENCAO,
    location: 'CASA DE MÁQUINAS', model: 'DEMO PARAFUSO 40', serial: 'DEMO-SN-2002', checklist: 'DEMO-003' },
  { id: 'demo-eq-ger-01', tag: 'DEMO-GER-01', description: 'GERADOR A DIESEL 150 KVA', area: SETORES.MANUTENCAO,
    location: 'CASA DE MÁQUINAS', model: 'DEMO DIESEL 150', serial: 'DEMO-SN-2003', checklist: 'DEMO-003' },
  { id: 'demo-eq-ext-01', tag: 'DEMO-EXT-01', description: 'CONJUNTO DE EXTINTORES DO BLOCO ADMINISTRATIVO', area: SETORES.SESMT,
    location: 'BLOCO ADMINISTRATIVO', model: '', serial: '', checklist: 'DEMO-001' }
];

// Períodos de bloqueio (dias atrás): alimentam disponibilidade, MTBF e o histórico do equipamento.
// fim = null: continua bloqueado.
const bloqueios = [
  { equipamento: 'demo-eq-emp-01', inicio: -75, fim: -73, motivo: 'FREIO DE ESTACIONAMENTO NÃO SEGURA NA RAMPA' },
  { equipamento: 'demo-eq-emp-01', inicio: -20, fim: -19, motivo: 'VAZAMENTO DE ÓLEO NO CILINDRO DE ELEVAÇÃO' },
  { equipamento: 'demo-eq-plt-01', inicio: -45, fim: -42, motivo: 'BOTÃO DE EMERGÊNCIA SEM RESPOSTA' },
  { equipamento: 'demo-eq-emp-02', inicio: -1, fim: null, motivo: 'CINTO DE SEGURANÇA COM TRAVA QUEBRADA' }
];

const responsaveis = ['DEMO - JOÃO SILVA', 'DEMO - ANA COSTA', 'DEMO - PEDRO LIMA', 'DEMO - LUCAS ROCHA'];

// ---------------------------------------------------------------- inspeções
function respostasDe(checklist, falhas = {}) {
  return checklist.items.filter(item => item.tipoResposta).map(item => {
    const falha = falhas[item.item];
    let resposta;
    if (item.tipoResposta === 'Numero') {
      resposta = falha ?? Math.round(((item.limiteMinimo + item.limiteMaximo) / 2) * 10) / 10;
    } else {
      resposta = falha ? 'NÃO CONFORME' : 'CONFORME';
    }
    return {
      item: item.item,
      pergunta: item.descricao,
      resposta,
      observacao: falha ? `DEMO - ${typeof falha === 'number' ? 'VALOR FORA DA FAIXA' : 'ITEM REPROVADO NA INSPEÇÃO'}` : null
    };
  });
}

function montarInspecoes() {
  const lista = [];
  // Rondas e pré-usos distribuídos pelos últimos 4 meses, sem falhas.
  const rotina = [
    { checklist: 'DEMO-001', equipamento: 'demo-eq-ext-01', aCadaDias: 9 },
    { checklist: 'DEMO-002', equipamento: 'demo-eq-emp-01', aCadaDias: 4 },
    { checklist: 'DEMO-002', equipamento: 'demo-eq-emp-02', aCadaDias: 6 },
    { checklist: 'DEMO-003', equipamento: 'demo-eq-cmp-01', aCadaDias: 5 },
    { checklist: 'DEMO-004', equipamento: 'demo-eq-plt-01', aCadaDias: 12 }
  ];
  let contador = 0;
  for (const plano of rotina) {
    for (let dias = -118 + (contador % 3); dias <= -2; dias += plano.aCadaDias) {
      contador++;
      lista.push({ checklist: plano.checklist, equipamento: plano.equipamento, dias, horas: 8 + (contador % 8),
        responsavel: responsaveis[contador % responsaveis.length], falhas: {} });
    }
  }
  // Inspeções com problema (geram as OS de checklist e os bloqueios).
  lista.push(
    { id: 'demo-insp-falha-emp01-a', checklist: 'DEMO-002', equipamento: 'demo-eq-emp-01', dias: -75, horas: 7,
      responsavel: responsaveis[0], falhas: { '1.1': true } },
    { id: 'demo-insp-falha-emp01-b', checklist: 'DEMO-002', equipamento: 'demo-eq-emp-01', dias: -20, horas: 7,
      responsavel: responsaveis[1], falhas: { '2.1': true } },
    { id: 'demo-insp-falha-plt01', checklist: 'DEMO-004', equipamento: 'demo-eq-plt-01', dias: -45, horas: 9,
      responsavel: responsaveis[2], falhas: { '2': true } },
    { id: 'demo-insp-falha-emp02', checklist: 'DEMO-002', equipamento: 'demo-eq-emp-02', dias: -1, horas: 7,
      responsavel: responsaveis[3], falhas: { '1.2': true } },
    { id: 'demo-insp-falha-cmp01', checklist: 'DEMO-003', equipamento: 'demo-eq-cmp-01', dias: -10, horas: 10,
      responsavel: responsaveis[0], falhas: { '1.2': 104 } },
    { id: 'demo-insp-falha-ext01', checklist: 'DEMO-001', equipamento: 'demo-eq-ext-01', dias: -6, horas: 14,
      responsavel: responsaveis[1], falhas: { '1.2': 6.5 } }
  );
  return lista.map((inspecao, indice) => ({ ...inspecao, id: inspecao.id || `demo-insp-${String(indice + 1).padStart(3, '0')}` }));
}

// ---------------------------------------------------------------- OS
function montarOrdens() {
  let sequencia = 0;
  const numeroOs = () => `DEMO-OS-${String(++sequencia).padStart(4, '0')}`;
  const ordens = [];
  const nova = dados => {
    const gestor = gestorDo(dados.area);
    const abertaEm = momento(dados.abertaDias, dados.abertaHoras ?? 9);
    const historico = [evento(abertaEm, dados.solicitante, 'ABERTURA', `OS aberta (${dados.origem.toLowerCase()}) - dados de demonstração.`)];
    if (dados.prazo) historico.push(evento(momento(dados.abertaDias, (dados.abertaHoras ?? 9) + 1), gestor.name, 'PRAZO', `Prazo informado: ${dados.prazo.split('-').reverse().join('/')}.`));
    if (dados.status !== 'PENDENTE') historico.push(evento(momento(dados.abertaDias, (dados.abertaHoras ?? 9) + 2), gestor.name, 'STATUS', 'Status alterado para EM ANDAMENTO.'));
    if (dados.concluidaHoras != null) historico.push(evento(momento(dados.abertaDias, (dados.abertaHoras ?? 9) + dados.concluidaHoras), gestor.name, 'STATUS', 'Status alterado para CONCLUÍDA.'));
    ordens.push({
      id: `demo-os-${String(sequencia + 1).padStart(3, '0')}`,
      number: numeroOs(),
      ...dados,
      gestor,
      abertaEm,
      concluidaEm: dados.concluidaHoras != null ? momento(dados.abertaDias, (dados.abertaHoras ?? 9) + dados.concluidaHoras) : null,
      historico
    });
  };
  const doChecklist = (codigo, itemCodigo) => {
    const checklist = checklists.find(c => c.code === codigo);
    const item = checklist.items.find(i => i.item === itemCodigo);
    return { checklist, item };
  };
  const deInspecao = (inspecaoId, codigo, itemCodigo, resposta, extra) => {
    const { checklist, item } = doChecklist(codigo, itemCodigo);
    nova({ origem: 'CHECKLIST', inspecao: inspecaoId, checklist, item, resposta, area: checklist.area, ...extra });
  };

  // Corretivas de checklist ligadas a equipamentos (falhas para MTBF/MTTR).
  deInspecao('demo-insp-falha-emp01-a', 'DEMO-002', '1.1', 'NÃO CONFORME', {
    equipamento: 'demo-eq-emp-01', abertaDias: -75, abertaHoras: 7, criticidade: 'CRITICA', prazo: data(-74),
    status: 'CONCLUIDA', concluidaHoras: 30, solicitante: responsaveis[0],
    irregularidade: 'FREIO DE ESTACIONAMENTO NÃO SEGURA NA RAMPA', correcao: 'REGULAR OU TROCAR AS PASTILHAS DO FREIO' });
  deInspecao('demo-insp-falha-emp01-b', 'DEMO-002', '2.1', 'NÃO CONFORME', {
    equipamento: 'demo-eq-emp-01', abertaDias: -20, abertaHoras: 7, criticidade: 'ALTA', prazo: data(-17),
    status: 'CONCLUIDA', concluidaHoras: 20, solicitante: responsaveis[1],
    irregularidade: 'VAZAMENTO DE ÓLEO NO CILINDRO DE ELEVAÇÃO', correcao: 'TROCAR O RETENTOR DO CILINDRO' });
  deInspecao('demo-insp-falha-plt01', 'DEMO-004', '2', 'NÃO CONFORME', {
    equipamento: 'demo-eq-plt-01', abertaDias: -45, abertaHoras: 9, criticidade: 'CRITICA', prazo: data(-44),
    status: 'CONCLUIDA', concluidaHoras: 70, solicitante: responsaveis[2],
    irregularidade: 'BOTÃO DE EMERGÊNCIA SEM RESPOSTA', correcao: 'SUBSTITUIR O BOTÃO E TESTAR O CIRCUITO' });
  deInspecao('demo-insp-falha-emp02', 'DEMO-002', '1.2', 'NÃO CONFORME', {
    equipamento: 'demo-eq-emp-02', abertaDias: -1, abertaHoras: 7, criticidade: 'CRITICA', prazo: data(0),
    status: 'EM_ANDAMENTO', solicitante: responsaveis[3],
    irregularidade: 'CINTO DE SEGURANÇA COM TRAVA QUEBRADA', correcao: 'TROCAR O CONJUNTO DO CINTO' });
  deInspecao('demo-insp-falha-cmp01', 'DEMO-003', '1.2', '104', {
    equipamento: 'demo-eq-cmp-01', abertaDias: -10, abertaHoras: 10, criticidade: 'ALTA', prazo: data(-7),
    status: 'EM_ANDAMENTO', solicitante: responsaveis[0],
    irregularidade: 'TEMPERATURA DO ÓLEO EM 104 °C (MÁXIMO 95 °C)', correcao: 'LIMPAR O RADIADOR E CONFERIR O NÍVEL DE ÓLEO' });
  deInspecao('demo-insp-falha-ext01', 'DEMO-001', '1.2', '6.5', {
    equipamento: 'demo-eq-ext-01', abertaDias: -6, abertaHoras: 14, criticidade: 'MEDIA', prazo: data(1),
    status: 'PENDENTE', solicitante: responsaveis[1],
    irregularidade: 'EXTINTOR DO CORREDOR B COM PRESSÃO BAIXA', correcao: 'ENVIAR PARA RECARGA E COLOCAR RESERVA' });

  // Avulsas.
  nova({ origem: 'AVULSA', area: SETORES.MANUTENCAO, equipamento: 'demo-eq-ger-01', local: 'DEMO-GER-01 · GERADOR A DIESEL 150 KVA',
    abertaDias: -33, criticidade: 'ALTA', prazo: data(-30), status: 'CONCLUIDA', concluidaHoras: 9, solicitante: responsaveis[2],
    irregularidade: 'GERADOR NÃO PARTIU NO TESTE SEMANAL', correcao: 'VERIFICAR BATERIA E MOTOR DE ARRANQUE' });
  nova({ origem: 'AVULSA', area: SETORES.OFICINA, equipamento: 'demo-eq-emp-01', local: 'DEMO-EMP-01 · EMPILHADEIRA ELÉTRICA 2,5 T',
    abertaDias: -50, criticidade: 'MEDIA', prazo: data(-43), status: 'CONCLUIDA', concluidaHoras: 50, solicitante: responsaveis[3],
    irregularidade: 'GARFO ESQUERDO COM FOLGA', correcao: 'REAPERTAR E TROCAR A TRAVA DO GARFO' });
  nova({ origem: 'AVULSA', area: SETORES.SESMT, local: 'DEMO - ESCADA DE EMERGÊNCIA DO BLOCO B',
    abertaDias: -4, criticidade: 'BAIXA', prazo: data(11), status: 'PENDENTE', solicitante: responsaveis[0],
    irregularidade: 'FITA ANTIDERRAPANTE SOLTA EM DOIS DEGRAUS', correcao: 'SUBSTITUIR A FITA ANTIDERRAPANTE' });
  nova({ origem: 'AVULSA', area: SETORES.MANUTENCAO, local: 'DEMO - ILUMINAÇÃO DO PÁTIO',
    abertaDias: -15, criticidade: null, prazo: null, status: 'PENDENTE', solicitante: responsaveis[1],
    irregularidade: 'TRÊS REFLETORES APAGADOS NO PÁTIO', correcao: 'TROCAR AS LÂMPADAS DOS REFLETORES' });
  return ordens;
}

// ---------------------------------------------------------------- planos preventivos
const planos = [
  { id: 'demo-plano-emp01-revisao', equipamento: 'demo-eq-emp-01', titulo: 'DEMO - REVISÃO DE 250 HORAS',
    tarefas: 'TROCAR FILTROS, LUBRIFICAR CORRENTES E CONFERIR FREIOS', intervalo: 30, antecedencia: 7,
    proxima: data(-3), ultima: data(-33), criticidade: 'ALTA', osAberta: { status: 'EM_ANDAMENTO', abertaDias: -10 } },
  { id: 'demo-plano-cmp01-oleo', equipamento: 'demo-eq-cmp-01', titulo: 'DEMO - TROCA DE ÓLEO E FILTRO DE AR',
    tarefas: 'TROCAR O ÓLEO, O FILTRO DE ÓLEO E O FILTRO DE AR', intervalo: 90, antecedencia: 10,
    proxima: data(4), ultima: data(-86), criticidade: 'MEDIA', osAberta: { status: 'PENDENTE', abertaDias: -6 } },
  { id: 'demo-plano-ger01-teste', equipamento: 'demo-eq-ger-01', titulo: 'DEMO - TESTE COM CARGA DO GERADOR',
    tarefas: 'RODAR O GERADOR COM CARGA POR 30 MINUTOS E REGISTRAR TENSÃO E FREQUÊNCIA', intervalo: 30, antecedencia: 5,
    proxima: data(18), ultima: data(-12), criticidade: 'ALTA', concluida: { abertaDias: -17, horas: 26 } },
  { id: 'demo-plano-plt01-inspecao', equipamento: 'demo-eq-plt-01', titulo: 'DEMO - INSPEÇÃO ANUAL DA PLATAFORMA',
    tarefas: 'INSPEÇÃO ESTRUTURAL, TESTE DE CARGA E LAUDO', intervalo: 365, antecedencia: 30,
    proxima: data(200), ultima: data(-165), criticidade: 'CRITICA' }
];

// ---------------------------------------------------------------- remoção
async function remover(client) {
  const contar = async (sql, params) => (await client.query(sql, params)).rowCount;
  const r = {};
  r.ordens = await contar(
    `DELETE FROM service_orders WHERE id LIKE 'demo-%' OR number LIKE 'DEMO-OS-%' OR area = ANY($1::text[])`, [NOMES_SETORES]);
  r.inspecoes = await contar(`DELETE FROM inspections WHERE id LIKE 'demo-%' OR area = ANY($1::text[])`, [NOMES_SETORES]);
  r.planos = await contar(
    `DELETE FROM maintenance_plans WHERE id LIKE 'demo-%'
       OR asset_id IN (SELECT id FROM assets WHERE id LIKE 'demo-%' OR area = ANY($1::text[]))`, [NOMES_SETORES]);
  r.equipamentos = await contar(`DELETE FROM assets WHERE id LIKE 'demo-%' OR area = ANY($1::text[])`, [NOMES_SETORES]);
  r.gestores = await contar(`DELETE FROM area_managers WHERE id LIKE 'demo-%' OR area = ANY($1::text[])`, [NOMES_SETORES]);
  r.checklists = await contar(`DELETE FROM checklists WHERE code LIKE 'DEMO-%' OR area = ANY($1::text[])`, [NOMES_SETORES]);
  // Quem recebeu um setor de demonstração como setor adicional perde só esse setor.
  await client.query(
    `UPDATE app_users SET additional_areas = ARRAY(
       SELECT setor FROM unnest(additional_areas) AS setor WHERE NOT (setor = ANY($1::text[]))),
       updated_at = NOW()
     WHERE additional_areas && $1::text[]`, [NOMES_SETORES]);
  const { rows: usuarios } = await client.query(
    `SELECT login FROM app_users WHERE area = ANY($1::text[]) ORDER BY login`, [NOMES_SETORES]);
  r.setores = await contar(`DELETE FROM areas WHERE name = ANY($1::text[])`, [NOMES_SETORES]);
  return { removidos: r, usuariosNoSetorDemo: usuarios.map(u => u.login) };
}

// ---------------------------------------------------------------- criação
async function criar(client) {
  for (const [nome, titulo, rotulo] of [
    [SETORES.MANUTENCAO, 'DEMO - CHECKLIST DE MANUTENÇÃO', 'TÉCNICO RESPONSÁVEL'],
    [SETORES.OFICINA, 'DEMO - CHECKLIST DA OFICINA', 'OPERADOR RESPONSÁVEL'],
    [SETORES.SESMT, 'DEMO - CHECKLIST DE SEGURANÇA DO TRABALHO', 'TÉCNICO DE SEGURANÇA']
  ]) {
    await client.query(
      `INSERT INTO areas (name, report_title, inspector_label, deadline_days_low, deadline_days_medium,
         deadline_days_high, deadline_days_critical)
       VALUES ($1, $2, $3, 15, 7, 3, 1)`, [nome, titulo, rotulo]);
  }

  for (const gestor of gestores) {
    await client.query(
      `INSERT INTO area_managers (id, name, area, email, whatsapp) VALUES ($1, $2, $3, $4, $5)`,
      [gestor.id, gestor.name, gestor.area, gestor.email, gestor.whatsapp]);
  }

  for (const checklist of checklists) {
    await client.query(
      `INSERT INTO checklists (code, revision, description, area, monthly_inspection_goal, items, kind, require_signature)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [checklist.code, hojeTexto.split('-').reverse().join('-'), checklist.description, checklist.area,
        checklist.goal, JSON.stringify(checklist.items), checklist.kind, checklist.signature]);
  }

  for (const eq of equipamentos) {
    await client.query(
      `INSERT INTO assets (id, tag, description, area, location, model, serial_number, checklist_code, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [eq.id, eq.tag, eq.description, eq.area, eq.location, eq.model, eq.serial, eq.checklist, momento(-120)]);
    await client.query(
      `INSERT INTO asset_events (asset_id, event_type, description, user_name, created_at)
       VALUES ($1, 'CADASTRO', 'Equipamento cadastrado (dados de demonstração).', 'DEMO', $2)`,
      [eq.id, momento(-120)]);
  }

  // Inspeções (e o evento de inspeção no histórico do equipamento).
  const inspecoes = montarInspecoes();
  for (const insp of inspecoes) {
    const checklist = checklists.find(c => c.code === insp.checklist);
    const executadaEm = momento(insp.dias, insp.horas);
    const respostas = respostasDe(checklist, insp.falhas);
    const temFalha = Object.keys(insp.falhas).length > 0;
    respostas.push({
      item: '__CHECKLIST_METADATA__', pergunta: '', resposta: '', observacao: null,
      observacoesRonda: temFalha ? 'DEMO - INSPEÇÃO COM ITEM REPROVADO.' : '', ordensServico: ''
    });
    await client.query(
      `INSERT INTO inspections (id, checklist_code, checklist_description, checklist_revision, area, executed_at,
         responsible_name, responses, asset_id, recorded_offline, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $6)`,
      [insp.id, checklist.code, checklist.description, hojeTexto.split('-').reverse().join('-'), checklist.area,
        executadaEm, insp.responsavel, JSON.stringify(respostas), insp.equipamento, insp.dias % 7 === 0]);
    const eq = equipamentos.find(e => e.id === insp.equipamento);
    await client.query(
      `INSERT INTO asset_events (asset_id, event_type, description, user_name, inspection_id, created_at)
       VALUES ($1, 'INSPECAO', $2, $3, $4, $5)`,
      [eq.id, `${checklist.kind === 'PRE_USO' ? 'Pré-uso' : 'Inspeção'} [${checklist.code}] ${temFalha ? 'com item não conforme' : 'aprovado'}.`,
        insp.responsavel, insp.id, executadaEm]);
  }

  // Bloqueios e liberações.
  for (const bloqueio of bloqueios) {
    const quemBloqueou = 'SISTEMA (PRÉ-USO)';
    await client.query(
      `INSERT INTO asset_events (asset_id, event_type, description, user_name, created_at)
       VALUES ($1, 'BLOQUEIO', $2, $3, $4)`,
      [bloqueio.equipamento, `Bloqueado: ${bloqueio.motivo}`, quemBloqueou, momento(bloqueio.inicio, 7)]);
    if (bloqueio.fim != null) {
      await client.query(
        `INSERT INTO asset_events (asset_id, event_type, description, user_name, created_at)
         VALUES ($1, 'LIBERACAO', $2, $3, $4)`,
        [bloqueio.equipamento, 'Liberado: CORREÇÃO FEITA E TESTADA (DEMO).', 'DEMO - CARLOS PEREIRA', momento(bloqueio.fim, 15)]);
    } else {
      await client.query(
        `UPDATE assets SET status = 'BLOQUEADO', blocked_reason = $2, blocked_at = $3, blocked_by = $4,
           blocked_inspection_id = 'demo-insp-falha-emp02'
         WHERE id = $1`,
        [bloqueio.equipamento, bloqueio.motivo, momento(bloqueio.inicio, 7), quemBloqueou]);
    }
  }

  // OS corretivas.
  const ordens = montarOrdens();
  const inserirOs = (os, extra = {}) => client.query(
    `INSERT INTO service_orders
       (id, number, inspection_id, checklist_code, checklist_description, checklist_revision, item_code, question,
        answer, irregularity, requested_correction, area, manager_id, manager_name, manager_email, manager_whatsapp,
        requester, opened_at, correction_deadline, deadline_reported_by, completed_at, status, notification_status,
        history, observations, origin, criticality, location, asset_id, plan_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22,
       'ENVIADA', $23, $24, $25, $26, $27, $28, $29)`,
    [os.id, os.number, os.inspecao || null, os.checklist?.code || '', os.checklist?.description || '',
      os.checklist ? hojeTexto.split('-').reverse().join('-') : '', os.item?.item || '', os.item?.descricao || '',
      os.resposta || '', os.irregularidade, os.correcao, os.area, os.gestor.id, os.gestor.name, os.gestor.email,
      os.gestor.whatsapp, os.solicitante, os.abertaEm, os.prazo || null, os.prazo ? os.gestor.name : null,
      os.concluidaEm, os.status, JSON.stringify(os.historico), extra.observacoes || '', os.origem,
      os.criticidade || null, os.local || '', os.equipamento || null, extra.plano || null]);
  for (const os of ordens) await inserirOs(os);

  // Planos preventivos e as OS preventivas (aberta para os vencidos/na antecedência, concluída no histórico).
  let numeroPreventiva = ordens.length;
  for (const plano of planos) {
    const eq = equipamentos.find(e => e.id === plano.equipamento);
    const gestor = gestorDo(eq.area);
    await client.query(
      `INSERT INTO maintenance_plans (id, asset_id, title, tasks, interval_days, lead_days, next_due, last_done_at,
         manager_id, criticality, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [plano.id, eq.id, plano.titulo, plano.tarefas, plano.intervalo, plano.antecedencia, plano.proxima, plano.ultima,
        gestor.id, plano.criticidade, momento(-120)]);
    const preventiva = (dados) => {
      numeroPreventiva++;
      const abertaEm = momento(dados.abertaDias, 6);
      const concluidaEm = dados.horas != null ? momento(dados.abertaDias, 6 + dados.horas) : null;
      const historico = [evento(abertaEm, 'SISTEMA', 'ABERTURA',
        `OS preventiva aberta pelo plano "${plano.titulo}" (a cada ${plano.intervalo} dia(s)) - dados de demonstração.`)];
      if (concluidaEm) historico.push(evento(concluidaEm, gestor.name, 'STATUS', 'Status alterado para CONCLUÍDA.'));
      return inserirOs({
        id: `demo-os-prev-${String(numeroPreventiva).padStart(3, '0')}`,
        number: `DEMO-OS-${String(numeroPreventiva).padStart(4, '0')}`,
        origem: 'PREVENTIVA', area: eq.area, gestor, solicitante: 'SISTEMA (PLANO PREVENTIVO)',
        irregularidade: `MANUTENÇÃO PREVENTIVA: ${plano.titulo}`, correcao: plano.tarefas,
        abertaEm, prazo: dados.prazo, concluidaEm, status: dados.status, historico,
        criticidade: plano.criticidade, local: `${eq.tag} · ${eq.description}`, equipamento: eq.id
      }, { plano: plano.id });
    };
    if (plano.osAberta) {
      await preventiva({ abertaDias: plano.osAberta.abertaDias, prazo: plano.proxima, status: plano.osAberta.status });
    }
    if (plano.concluida) {
      await preventiva({ abertaDias: plano.concluida.abertaDias, prazo: data(plano.concluida.abertaDias + plano.antecedencia),
        status: 'CONCLUIDA', horas: plano.concluida.horas });
    }
  }

  return {
    setores: NOMES_SETORES.length, gestores: gestores.length, checklists: checklists.length,
    equipamentos: equipamentos.length, inspecoes: inspecoes.length,
    ordens: ordens.length + planos.filter(p => p.osAberta).length + planos.filter(p => p.concluida).length,
    planos: planos.length
  };
}

// ---------------------------------------------------------------- execução
const apenasRemover = process.argv.includes('--remover');
const client = await pool.connect();
try {
  await client.query('BEGIN');
  const remocao = await remover(client);
  const criados = apenasRemover ? null : await criar(client);
  await client.query('COMMIT');

  const r = remocao.removidos;
  const totalRemovido = Object.values(r).reduce((soma, valor) => soma + valor, 0);
  if (totalRemovido) {
    console.log(`Dados de demonstração removidos: ${r.setores} setor(es), ${r.gestores} gestor(es), ` +
      `${r.checklists} checklist(s), ${r.equipamentos} equipamento(s), ${r.planos} plano(s), ` +
      `${r.inspecoes} inspeção(ões) e ${r.ordens} OS.`);
  } else if (apenasRemover) {
    console.log('Nenhum dado de demonstração encontrado.');
  }
  if (remocao.usuariosNoSetorDemo.length) {
    console.log(`Atenção: estes usuários têm um setor de demonstração como setor principal: ` +
      `${remocao.usuariosNoSetorDemo.join(', ')}. Troque o setor deles na tela Gerenciar Usuários.`);
  }
  if (criados) {
    console.log(`Dados de demonstração criados: ${criados.setores} setores, ${criados.gestores} gestores, ` +
      `${criados.checklists} checklists, ${criados.equipamentos} equipamentos, ${criados.planos} planos preventivos, ` +
      `${criados.inspecoes} inspeções e ${criados.ordens} OS.`);
  }
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('Falha nos dados de demonstração (nada foi gravado):', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await closePool();
}
