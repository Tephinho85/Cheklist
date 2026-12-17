// src/server.js
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { pool, closePool } from './config.js';
import { criarToken, hashPassword, verificarToken, verifyPassword } from './security.js';
import { processarFilaNotificacoes, recuperarNotificacoesInterrompidas } from './notifications.js';
import {
  assinaturaValida, CRITICIDADES, dataLocalMaisDias, diasDePrazo, imagemValida, indicadoresEquipamento,
  itensQueBloqueiam, normalizarNomeSetor, planoPrecisaDeOs, resumoOrdens, situacaoPlano
} from './regras.js';

// Render (e outras hospedagens) informam a porta em PORT; localmente vale API_PORT.
const PORT = Number(process.env.PORT || process.env.API_PORT || 3000);

// Origens que podem chamar a API pelo navegador/WebView. Sem CORS_ORIGINS, valem as
// origens dos apps (APK Android, app Windows) e do ambiente de desenvolvimento.
const ORIGENS_PADRAO = [
  'https://localhost', 'http://localhost', 'capacitor://localhost', 'app://checklist',
  'http://localhost:4200', 'http://localhost:8100'
];
const ORIGENS_PERMITIDAS = new Set(
  (process.env.CORS_ORIGINS || ORIGENS_PADRAO.join(','))
    .split(',').map(origem => origem.trim()).filter(Boolean)
);
const TODAS_PERMISSOES = [
  'RESPONDER_CHECKLIST', 'CADASTRAR_CHECKLIST', 'GERENCIAR_USUARIOS',
  'GESTORES_AREA', 'ORDENS_SERVICO', 'DASHBOARD_METAS',
  'EDITAR_CHECKLIST', 'EXCLUIR_CHECKLIST',
  'EDITAR_GESTOR', 'EXCLUIR_GESTOR',
  'EDITAR_USUARIO', 'EXCLUIR_USUARIO',
  'EDITAR_OS', 'EXCLUIR_OS',
  'EQUIPAMENTOS', 'EDITAR_EQUIPAMENTO', 'EXCLUIR_EQUIPAMENTO', 'LIBERAR_EQUIPAMENTO',
  'PREVENTIVA', 'EDITAR_PREVENTIVA', 'EXCLUIR_PREVENTIVA', 'INDICADORES_MANUTENCAO'
];

const app = express();
app.set('etag', false);
// Atrás do proxy HTTPS da hospedagem: usa o IP real do cliente nos limites de acesso.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
app.use(helmet());
app.use(cors({
  // Requisições sem Origin (apps nativos, curl, health check) não passam por CORS.
  origin: (origin, callback) => callback(null, !origin || ORIGENS_PERMITIDAS.has(origin))
}));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 60_000, max: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
const limiteLogin = rateLimit({
  windowMs: 15 * 60_000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas de login. Aguarde 15 minutos e tente novamente.' }
});
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    const { rows } = await pool.query('select 1 as ok');
    res.json({ ok: rows[0]?.ok === 1, ts: new Date().toISOString() });
  } catch (err) {
    console.error('[health]', err.message);
    res.status(503).json({ ok: false, error: 'Banco de dados indisponível.' });
  }
});

app.get('/api/ping-db', async (req, res) => {
  try {
    const { rows } = await pool.query('select now() as now');
    res.json({ now: rows[0].now });
  } catch (err) {
    console.error('[ping-db]', err.message);
    res.status(500).json({ error: 'Banco de dados indisponível.' });
  }
});

app.post('/api/auth/login', limiteLogin, async (req, res) => {
  const { login, password } = req.body || {};
  if (typeof login !== 'string' || typeof password !== 'string' || !login.trim() || !password) {
    return res.status(400).json({ error: 'Informe usuário e senha.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, login, password_hash, name, area, signature_profile, access_level,
              can_sign, screen_permissions, additional_areas
       FROM app_users
       WHERE login = $1 AND active = TRUE
       LIMIT 1`,
      [login.trim().toUpperCase()]
    );

    const usuario = rows[0];
    if (!usuario) {
      return res.status(401).json({ error: 'Usuário ou senha inválidos.' });
    }

    if (!(await verifyPassword(password, usuario.password_hash))) {
      return res.status(401).json({ error: 'Usuário ou senha inválidos.' });
    }

    const token = criarToken(usuario.id);

    return res.json({
      token,
      user: {
        id: usuario.id,
        login: usuario.login,
        nome: usuario.name,
        setor: usuario.area,
        perfil: usuario.signature_profile,
        podeAssinar: usuario.can_sign,
        accessLevel: usuario.login === 'ADMIN' ? 'SUPERVISOR' : usuario.access_level,
        veTodosSetores: usuario.login === 'ADMIN',
        permissions: usuario.login === 'ADMIN' ? TODAS_PERMISSOES : (usuario.screen_permissions || []),
        name: usuario.name,
        sector: usuario.area,
        setoresAdicionais: usuario.additional_areas || []
      }
    });

  } catch (error) {
    console.error('Erro no login:', error);
    return res.status(500).json({ error: 'Erro interno no servidor.' });
  }
});

const api = express.Router();

api.use(async (req, res, next) => {
  try {
    const authorization = req.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    const claims = verificarToken(token);
    if (!claims) return res.status(401).json({ error: 'Sessão inválida ou expirada.' });

    const { rows } = await pool.query(
      `SELECT id, login, area, access_level, screen_permissions,
              ARRAY(
                SELECT DISTINCT UPPER(BTRIM(setor))
                FROM unnest(array_prepend(area, additional_areas)) AS setor
                WHERE BTRIM(setor) <> ''
              ) AS areas
       FROM app_users
       WHERE id = $1 AND active = TRUE`,
      [claims.sub]
    );
    if (!rows[0]) return res.status(401).json({ error: 'Usuário inativo ou inexistente.' });

    // Só o ADMIN vê todos os setores; os demais (supervisores inclusive) ficam no setor
    // principal e nos setores adicionais do cadastro.
    req.user = rows[0].login === 'ADMIN'
      ? { ...rows[0], access_level: 'SUPERVISOR', screen_permissions: TODAS_PERMISSOES, veTodosSetores: true }
      : { ...rows[0], veTodosSetores: false };
    next();
  } catch (error) {
    next(error);
  }
});

function permitir(...permissions) {
  return (req, res, next) => {
    if (req.user.login === 'ADMIN') return next();
    const granted = req.user.screen_permissions || [];
    if (permissions.some(permission => granted.includes(permission))) return next();
    return res.status(403).json({ error: 'Usuário sem permissão para esta operação.' });
  };
}

const PERMISSOES_DISPONIVEIS = new Set(TODAS_PERMISSOES);

function exigirSupervisor(req, res, next) {
  if (req.user.access_level === 'SUPERVISOR') return next();
  return res.status(403).json({ error: 'Somente um supervisor pode gerenciar usuários.' });
}

function validarPermissoes(permissoes) {
  return Array.isArray(permissoes) &&
    permissoes.every(permission => typeof permission === 'string' && PERMISSOES_DISPONIVEIS.has(permission));
}

// O usuário atua no setor principal e nos setores adicionais; o ADMIN, em todos.
function usuarioTemSetor(user, area) {
  if (user.veTodosSetores) return true;
  return (user.areas || []).includes(normalizarNomeSetor(area));
}

// Confere se a área informada está cadastrada e devolve o nome oficial do setor.
// Em cadastros novos o setor também precisa estar ativo.
async function resolverSetor(area, { exigirAtivo = true } = {}) {
  const nome = normalizarNomeSetor(area);
  if (!nome) return null;
  const { rows } = await pool.query('SELECT name, active FROM areas WHERE name = $1', [nome]);
  if (!rows[0] || (exigirAtivo && !rows[0].active)) return null;
  return rows[0].name;
}

// Resolve a lista de setores adicionais de um usuário: nomes oficiais, sem repetir o principal.
async function resolverSetoresAdicionais(lista, principal, opcoes) {
  if (lista === undefined || lista === null) return [];
  if (!Array.isArray(lista)) return null;
  const resolvidos = [];
  for (const item of lista) {
    const nome = await resolverSetor(item, opcoes);
    if (!nome) return null;
    if (nome !== principal && !resolvidos.includes(nome)) resolvidos.push(nome);
  }
  return resolvidos;
}

const ERRO_SETOR = 'Setor não cadastrado ou inativo. Cadastre-o na tela Setores.';

// Tabelas que guardam o nome do setor como texto (mantidas iguais ao renomear/mesclar).
const TABELAS_COM_SETOR = ['checklists', 'app_users', 'area_managers', 'inspections', 'service_orders', 'assets'];

const COLUNAS_SETOR = `name, report_title, inspector_label, active,
  deadline_days_low, deadline_days_medium, deadline_days_high, deadline_days_critical`;

// Prazos padrão (dias) por criticidade, usados se o corpo não informar.
const PRAZOS_PADRAO = { low: 15, medium: 7, high: 3, critical: 1 };
const COLUNA_PRAZO_POR_CRITICIDADE = {
  BAIXA: 'deadline_days_low',
  MEDIA: 'deadline_days_medium',
  ALTA: 'deadline_days_high',
  CRITICA: 'deadline_days_critical'
};

function exigirSupervisorSetores(req, res, next) {
  if (req.user.access_level === 'SUPERVISOR') return next();
  return res.status(403).json({ error: 'Somente um supervisor pode gerenciar setores.' });
}

function setorDoCorpo(body) {
  const prazos = body.deadline_days ?? body.prazosDias ?? {};
  return {
    name: normalizarNomeSetor(body.name ?? body.nome),
    reportTitle: normalizarNomeSetor(body.report_title ?? body.tituloRelatorio) || 'CHECKLIST DE INSPEÇÃO',
    inspectorLabel: normalizarNomeSetor(body.inspector_label ?? body.rotuloResponsavel) || 'RESPONSÁVEL PELA INSPEÇÃO',
    active: body.active ?? body.ativo ?? true,
    days: {
      low: diasDePrazo(body.deadline_days_low ?? prazos.BAIXA, PRAZOS_PADRAO.low),
      medium: diasDePrazo(body.deadline_days_medium ?? prazos.MEDIA, PRAZOS_PADRAO.medium),
      high: diasDePrazo(body.deadline_days_high ?? prazos.ALTA, PRAZOS_PADRAO.high),
      critical: diasDePrazo(body.deadline_days_critical ?? prazos.CRITICA, PRAZOS_PADRAO.critical)
    }
  };
}

function erroSetorInvalido(setor) {
  if (!setor.name || setor.name.length > 60) return 'Informe o nome do setor (até 60 caracteres).';
  if (Object.values(setor.days).some(Number.isNaN)) return 'Os prazos por criticidade devem ser dias inteiros entre 0 e 365.';
  return null;
}

function valoresSetor(setor) {
  return [setor.name, setor.reportTitle, setor.inspectorLabel, Boolean(setor.active),
    setor.days.low, setor.days.medium, setor.days.high, setor.days.critical];
}

api.get('/areas', async (req, res) => {
  const { rows } = await pool.query(`SELECT ${COLUNAS_SETOR} FROM areas ORDER BY name`);
  res.json(rows);
});

api.post('/areas', exigirSupervisorSetores, async (req, res) => {
  const setor = setorDoCorpo(req.body || {});
  const erro = erroSetorInvalido(setor);
  if (erro) return res.status(400).json({ error: erro });
  const { rows } = await pool.query(
    `INSERT INTO areas (${COLUNAS_SETOR})
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (name) DO NOTHING
     RETURNING ${COLUNAS_SETOR}`,
    valoresSetor(setor)
  );
  if (!rows[0]) return res.status(409).json({ error: 'Já existe um setor com este nome.' });
  res.status(201).json(rows[0]);
});

const SQL_ATUALIZAR_SETOR = `UPDATE areas
  SET report_title = $2, inspector_label = $3, active = $4,
      deadline_days_low = $5, deadline_days_medium = $6, deadline_days_high = $7,
      deadline_days_critical = $8, updated_at = NOW()
  WHERE name = $1`;

// Atualiza o setor. Se o nome mudar, todos os registros passam para o novo nome.
// Se o novo nome já existir, é preciso enviar merge=true para juntar os dois setores.
api.put('/areas/:name', exigirSupervisorSetores, async (req, res) => {
  const nomeAtual = normalizarNomeSetor(req.params.name);
  const setor = setorDoCorpo(req.body || {});
  const erro = erroSetorInvalido(setor);
  if (erro) return res.status(400).json({ error: erro });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const atual = await client.query('SELECT name FROM areas WHERE name = $1 FOR UPDATE', [nomeAtual]);
    if (!atual.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Setor não encontrado.' });
    }

    if (setor.name === nomeAtual) {
      const { rows } = await client.query(`${SQL_ATUALIZAR_SETOR} RETURNING ${COLUNAS_SETOR}`, valoresSetor(setor));
      await client.query('COMMIT');
      return res.json(rows[0]);
    }

    const destino = await client.query('SELECT name FROM areas WHERE name = $1 FOR UPDATE', [setor.name]);
    if (destino.rows[0] && req.body?.merge !== true) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: `Já existe o setor ${setor.name}. Confirme para juntar os dois setores.`,
        code: 'AREA_EXISTS'
      });
    }

    if (destino.rows[0]) {
      await client.query(SQL_ATUALIZAR_SETOR, valoresSetor(setor));
    } else {
      await client.query(
        `INSERT INTO areas (${COLUNAS_SETOR}) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        valoresSetor(setor)
      );
    }
    for (const tabela of TABELAS_COM_SETOR) {
      await client.query(
        `UPDATE ${tabela} SET area = $1 WHERE UPPER(BTRIM(area)) = $2`,
        [setor.name, nomeAtual]
      );
    }
    // Setores adicionais dos usuários: troca o nome antigo pelo novo, sem repetir o principal.
    await client.query(
      `UPDATE app_users
       SET additional_areas = ARRAY(
         SELECT DISTINCT novo
         FROM (
           SELECT CASE WHEN UPPER(BTRIM(setor)) = $2 THEN $1 ELSE setor END AS novo
           FROM unnest(additional_areas) AS setor
         ) trocados
         WHERE novo <> app_users.area
       )
       WHERE EXISTS (SELECT 1 FROM unnest(additional_areas) AS setor WHERE UPPER(BTRIM(setor)) = $2)`,
      [setor.name, nomeAtual]
    );
    await client.query('DELETE FROM areas WHERE name = $1', [nomeAtual]);
    const { rows } = await client.query(`SELECT ${COLUNAS_SETOR} FROM areas WHERE name = $1`, [setor.name]);
    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

api.delete('/areas/:name', exigirSupervisorSetores, async (req, res) => {
  const nome = normalizarNomeSetor(req.params.name);
  const { rows } = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM checklists WHERE UPPER(BTRIM(area)) = $1)::integer AS checklists,
       (SELECT COUNT(*) FROM app_users
         WHERE UPPER(BTRIM(area)) = $1
            OR EXISTS (SELECT 1 FROM unnest(additional_areas) AS setor WHERE UPPER(BTRIM(setor)) = $1)
       )::integer AS usuarios,
       (SELECT COUNT(*) FROM area_managers WHERE UPPER(BTRIM(area)) = $1)::integer AS gestores,
       (SELECT COUNT(*) FROM assets WHERE UPPER(BTRIM(area)) = $1)::integer AS equipamentos`,
    [nome]
  );
  const uso = rows[0];
  if (uso.checklists || uso.usuarios || uso.gestores || uso.equipamentos) {
    return res.status(409).json({
      error: `O setor está em uso (${uso.checklists} checklist(s), ${uso.usuarios} usuário(s), ` +
        `${uso.gestores} gestor(es), ${uso.equipamentos} equipamento(s)). ` +
        'Inative-o ou mova esses cadastros antes de excluir.'
    });
  }
  const { rowCount } = await pool.query('DELETE FROM areas WHERE name = $1', [nome]);
  if (!rowCount) return res.status(404).json({ error: 'Setor não encontrado.' });
  res.status(204).end();
});

// INSPECAO (padrão) ou PRE_USO (checklist feito antes de usar um equipamento).
function tipoDoChecklist(body) {
  return (body.kind ?? body.tipo) === 'PRE_USO' ? 'PRE_USO' : 'INSPECAO';
}

// Checklist que só pode ser finalizado com a assinatura desenhada do responsável.
function exigeAssinatura(body) {
  return (body.require_signature ?? body.exigeAssinatura) === true;
}

api.get('/checklists', permitir(
  'RESPONDER_CHECKLIST', 'CADASTRAR_CHECKLIST', 'DASHBOARD_METAS', 'EDITAR_CHECKLIST', 'EXCLUIR_CHECKLIST'
), async (req, res) => {
  const values = [];
  const where = req.user.veTodosSetores
    ? ''
    : (values.push(req.user.areas), 'WHERE UPPER(BTRIM(area)) = ANY($1::text[])');
  const { rows } = await pool.query(
    `SELECT code, revision, description, area AS sector, monthly_inspection_goal, items, kind,
            require_signature
     FROM checklists ${where} ORDER BY code`,
    values
  );
  res.json(rows);
});

api.post('/checklists', permitir('CADASTRAR_CHECKLIST'), async (req, res) => {
  const body = req.body || {};
  const code = body.code ?? body.codigo;
  const area = await resolverSetor(body.sector ?? body.setor);
  const description = body.description ?? body.descricao;
  const revision = body.revision ?? body.revisao;
  const items = body.items ?? body.itens;
  if (!code || !description || !revision || !Array.isArray(items)) {
    return res.status(400).json({ error: 'Dados do checklist incompletos ou inválidos.' });
  }
  if (!area) return res.status(400).json({ error: ERRO_SETOR });
  if (!usuarioTemSetor(req.user, area)) {
    return res.status(403).json({ error: 'Sem permissão para cadastrar checklists em outra área.' });
  }
  const { rows } = await pool.query(
    `INSERT INTO checklists (code, revision, description, area, monthly_inspection_goal, items, kind,
       require_signature)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (code) DO NOTHING
     RETURNING code, revision, description, area AS sector, monthly_inspection_goal, items, kind, require_signature`,
    [code, revision, description, area,
      Number(body.monthly_inspection_goal ?? body.metaInspecoesMensais) || 0, JSON.stringify(items),
      tipoDoChecklist(body), exigeAssinatura(body)]
  );
  if (!rows[0]) return res.status(409).json({ error: 'Já existe um checklist com este código.' });
  res.status(201).json(rows[0]);
});

api.put('/checklists/:code', permitir('EDITAR_CHECKLIST'), async (req, res) => {
  const body = req.body || {};
  const area = await resolverSetor(body.sector ?? body.setor, { exigirAtivo: false });
  const description = body.description ?? body.descricao;
  const revision = body.revision ?? body.revisao;
  const items = body.items ?? body.itens;
  if (!req.params.code || !description || !revision || !Array.isArray(items)) {
    return res.status(400).json({ error: 'Dados do checklist incompletos ou inválidos.' });
  }
  if (!area) return res.status(400).json({ error: ERRO_SETOR });
  if (!usuarioTemSetor(req.user, area)) {
    return res.status(403).json({ error: 'Sem permissão para alterar checklists de outra área.' });
  }
  const { rows } = await pool.query(
    `UPDATE checklists
     SET revision = $2, description = $3, area = $4, monthly_inspection_goal = $5,
         items = $6, kind = $9, require_signature = $10, updated_at = NOW()
     WHERE code = $1 AND ($7::boolean OR UPPER(BTRIM(area)) = ANY($8::text[]))
     RETURNING code, revision, description, area AS sector, monthly_inspection_goal, items, kind, require_signature`,
    [req.params.code, revision, description, area,
      Number(body.monthly_inspection_goal ?? body.metaInspecoesMensais) || 0,
      JSON.stringify(items), req.user.veTodosSetores, req.user.areas, tipoDoChecklist(body),
      exigeAssinatura(body)]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Checklist não encontrado para esta área.' });
  res.json(rows[0]);
});

api.delete('/checklists/:code', permitir('EXCLUIR_CHECKLIST'), async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM checklists
     WHERE code = $1 AND ($2::boolean OR UPPER(BTRIM(area)) = ANY($3::text[]))`,
    [req.params.code, req.user.veTodosSetores, req.user.areas]
  );
  if (!rowCount) return res.status(404).json({ error: 'Checklist não encontrado.' });
  res.status(204).end();
});

api.get('/inspections', permitir('RESPONDER_CHECKLIST', 'DASHBOARD_METAS'), async (req, res) => {
  const values = [];
  const where = req.user.veTodosSetores
    ? ''
    : (values.push(req.user.areas), 'WHERE UPPER(BTRIM(inspections.area)) = ANY($1::text[])');
  const { rows } = await pool.query(
    `SELECT inspections.id, inspections.checklist_code, inspections.checklist_description AS description,
            inspections.checklist_revision AS revision, inspections.executed_at, inspections.area,
            inspections.responsible_name AS inspector, users.login AS inspector_login,
            inspections.responses AS answers, inspections.asset_id,
            assets.tag AS asset_tag, assets.description AS asset_description,
            inspections.signature_png IS NOT NULL AS has_signature, inspections.signed_at,
            inspections.recorded_offline, inspections.created_at AS received_at
     FROM inspections
     LEFT JOIN app_users users ON users.id = inspections.responsible_user_id
     LEFT JOIN assets ON assets.id = inspections.asset_id
     ${where} ORDER BY inspections.executed_at DESC`,
    values
  );
  res.json(rows);
});

// Assinatura de uma inspeção (o histórico não traz a imagem, só has_signature).
api.get('/inspections/:id/signature', permitir('RESPONDER_CHECKLIST', 'DASHBOARD_METAS'), async (req, res) => {
  const values = [req.params.id];
  const escopo = req.user.veTodosSetores
    ? ''
    : (values.push(req.user.areas), 'AND UPPER(BTRIM(area)) = ANY($2::text[])');
  const { rows } = await pool.query(
    `SELECT signature_png, signed_at, responsible_name FROM inspections WHERE id = $1 ${escopo}`,
    values
  );
  if (!rows[0]?.signature_png) return res.status(404).json({ error: 'Inspeção sem assinatura.' });
  res.json({ signature: rows[0].signature_png, signed_at: rows[0].signed_at, inspector: rows[0].responsible_name });
});

// Resposta de uma inspeção já gravada (reenvio da fila offline ou do botão gravar).
async function inspecaoJaGravada(req, id) {
  const { rows } = await pool.query(
    `SELECT inspections.id, inspections.checklist_code, inspections.checklist_description AS description,
            inspections.checklist_revision AS revision, inspections.executed_at,
            inspections.responsible_name AS inspector, inspections.responses AS answers,
            inspections.asset_id, inspections.responsible_user_id
     FROM inspections WHERE id = $1`,
    [id]
  );
  const inspecao = rows[0];
  if (!inspecao) return null;
  if (inspecao.responsible_user_id !== req.user.id) return { conflito: true };
  delete inspecao.responsible_user_id;
  let asset = null;
  if (inspecao.asset_id) {
    const resultado = await pool.query(`SELECT ${COLUNAS_EQUIPAMENTO} FROM assets WHERE id = $1`, [inspecao.asset_id]);
    if (resultado.rows[0]) {
      const bloqueioDestaInspecao = resultado.rows[0].blocked_inspection_id === id;
      asset = { ...resultado.rows[0], blocked_now: bloqueioDestaInspecao, failed_items: [] };
    }
  }
  return { ...inspecao, asset, already_saved: true };
}

api.post('/inspections', permitir('RESPONDER_CHECKLIST'), async (req, res) => {
  const body = req.body || {};
  if (!body.id || !body.checklist_code || !body.description || !body.executed_at ||
      !body.inspector || !Array.isArray(body.answers)) {
    return res.status(400).json({ error: 'Dados da inspeção incompletos ou inválidos.' });
  }
  const executadaEm = new Date(body.executed_at);
  if (Number.isNaN(executadaEm.getTime()) || executadaEm.getTime() > Date.now() + 10 * 60 * 1000) {
    return res.status(400).json({ error: 'Data de execução da inspeção inválida.' });
  }
  // Idempotente: a fila offline pode reenviar a mesma inspeção depois de uma queda de conexão.
  const existente = await inspecaoJaGravada(req, String(body.id));
  if (existente?.conflito) return res.status(409).json({ error: 'Já existe outra inspeção com este identificador.' });
  if (existente) return res.status(200).json(existente);

  const checklistResult = await pool.query(
    `SELECT code, revision, description, area, items, kind, require_signature
     FROM checklists
     WHERE code = $1 AND ($2::boolean OR UPPER(BTRIM(area)) = ANY($3::text[]))`,
    [body.checklist_code, req.user.veTodosSetores, req.user.areas]
  );
  const checklist = checklistResult.rows[0];
  if (!checklist) return res.status(404).json({ error: 'Checklist não encontrado para esta área.' });

  const assetId = textoPreenchido(body.asset_id) ? String(body.asset_id) : null;
  if (checklist.kind === 'PRE_USO' && !assetId) {
    return res.status(400).json({ error: 'Checklist de pré-uso: informe o equipamento (leia o QR ou escolha na lista).' });
  }
  let assinatura = null;
  if (textoPreenchido(body.signature)) {
    assinatura = assinaturaValida(body.signature);
    if (!assinatura) return res.status(400).json({ error: 'Assinatura inválida: envie um PNG de até 200 KB.' });
  }
  if (checklist.require_signature && !assinatura) {
    return res.status(400).json({ error: 'Este checklist exige a assinatura do responsável.' });
  }
  const assinadaEm = assinatura && body.signed_at && !Number.isNaN(new Date(body.signed_at).getTime())
    ? new Date(body.signed_at).toISOString()
    : (assinatura ? executadaEm.toISOString() : null);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let asset = null;
    if (assetId) {
      const assetResult = await client.query(
        `SELECT id, tag, description, status FROM assets
         WHERE id = $1 AND active = TRUE ${escopoSetorUsuario(req, 'area', 2)}
         FOR UPDATE`,
        req.user.veTodosSetores ? [assetId] : [assetId, req.user.areas]
      );
      asset = assetResult.rows[0];
      if (!asset) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Equipamento não encontrado, inativo ou de outro setor.' });
      }
    }

    const { rows } = await client.query(
      `INSERT INTO inspections
         (id, checklist_code, checklist_description, checklist_revision, area, executed_at,
          responsible_user_id, responsible_name, responses, asset_id,
         signature_png, signed_at, recorded_offline)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id, checklist_code, checklist_description AS description,
         checklist_revision AS revision, executed_at, responsible_name AS inspector,
         responses AS answers, asset_id`,
      [body.id, checklist.code, checklist.description, checklist.revision, checklist.area,
        executadaEm.toISOString(), req.user.id, body.inspector, JSON.stringify(body.answers), assetId,
        assinatura, assinadaEm, body.offline === true]
    );

    // O servidor decide o bloqueio: itens marcados como "bloqueia o equipamento" e respondidos
    // como não conformes. Uma inspeção aprovada não libera um equipamento já bloqueado.
    let resultadoEquipamento = null;
    if (asset) {
      const bloqueios = itensQueBloqueiam(checklist.items, body.answers);
      const descricaoItens = bloqueios.map(item => `${item.item} ${item.descricao}`).join('; ');
      await client.query(
        `INSERT INTO asset_events (asset_id, event_type, description, user_name, inspection_id)
         VALUES ($1, 'INSPECAO', $2, $3, $4)`,
        [asset.id,
          bloqueios.length
            ? `Checklist ${checklist.code} reprovado em item(ns) crítico(s): ${descricaoItens}.`
            : `Checklist ${checklist.code} sem itens críticos não conformes.`,
          body.inspector, body.id]
      );
      let bloqueou = false;
      if (bloqueios.length && asset.status !== 'BLOQUEADO') {
        await client.query(
          `UPDATE assets
           SET status = 'BLOQUEADO', blocked_reason = $2, blocked_at = NOW(), blocked_by = $3,
               blocked_inspection_id = $4, updated_at = NOW()
           WHERE id = $1`,
          [asset.id, `Itens críticos não conformes: ${descricaoItens}`, body.inspector, body.id]
        );
        await client.query(
          `INSERT INTO asset_events (asset_id, event_type, description, user_name, inspection_id)
           VALUES ($1, 'BLOQUEIO', $2, $3, $4)`,
          [asset.id, `Bloqueado automaticamente pelo checklist ${checklist.code}: ${descricaoItens}.`,
            body.inspector, body.id]
        );
        bloqueou = true;
      }
      const atualizado = await client.query(
        `SELECT ${COLUNAS_EQUIPAMENTO} FROM assets WHERE id = $1`, [asset.id]
      );
      resultadoEquipamento = {
        ...atualizado.rows[0],
        blocked_now: bloqueou,
        failed_items: bloqueios.map(item => ({ item: item.item, descricao: item.descricao }))
      };
    }

    await client.query('COMMIT');
    res.status(201).json({ ...rows[0], asset: resultadoEquipamento });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

// Supervisores (exceto o ADMIN) só veem e gerenciam usuários cujos setores, o principal e
// todos os adicionais, estejam entre os setores do próprio supervisor. O ADMIN só o ADMIN altera.
const SQL_USUARIO_NO_ESCOPO = (posicao) => `login <> 'ADMIN' AND NOT EXISTS (
  SELECT 1 FROM unnest(array_prepend(area, additional_areas)) AS setor
  WHERE BTRIM(setor) <> '' AND UPPER(BTRIM(setor)) <> ALL($${posicao}::text[]))`;

function usuarioNoEscopo(req, alvo) {
  if (req.user.veTodosSetores) return true;
  if (alvo.login === 'ADMIN') return false;
  return [alvo.area, ...(alvo.additional_areas || [])]
    .filter(setor => String(setor || '').trim())
    .every(setor => usuarioTemSetor(req.user, setor));
}

const ERRO_SETOR_USUARIO = 'Sem permissão para atribuir setores em que você não atua.';

api.get('/users', permitir('GERENCIAR_USUARIOS', 'EDITAR_USUARIO', 'EXCLUIR_USUARIO'), exigirSupervisor, async (req, res) => {
  const values = [];
  const where = req.user.veTodosSetores ? '' : (values.push(req.user.areas), `WHERE ${SQL_USUARIO_NO_ESCOPO(1)}`);
  const { rows } = await pool.query(
    `SELECT id, login, name, area, additional_areas, signature_profile, access_level, can_sign,
            screen_permissions, active
     FROM app_users ${where} ORDER BY name, login`,
    values
  );
  res.json(rows);
});

api.post('/users', permitir('GERENCIAR_USUARIOS'), exigirSupervisor, async (req, res) => {
  const body = req.body || {};
  const login = String(body.login || '').trim().toUpperCase();
  const name = String(body.name ?? body.nome ?? '').trim();
  const areaInformada = String(body.area ?? body.setor ?? '').trim();
  const signatureProfile = body.signature_profile ?? body.perfil;
  const accessLevel = body.access_level ?? body.accessLevel ?? 'OPERADOR';
  const permissions = body.screen_permissions ?? body.permissions ?? [];
  const password = body.password;

  if (!login || !name || !areaInformada || !['TITULAR', 'AUXILIAR'].includes(signatureProfile) ||
      !['OPERADOR', 'SUPERVISOR'].includes(accessLevel) || typeof password !== 'string' ||
      password.length < 12 || !validarPermissoes(permissions)) {
    return res.status(400).json({ error: 'Dados inválidos. A senha deve ter ao menos 12 caracteres e as permissões devem ser válidas.' });
  }
  const area = await resolverSetor(areaInformada);
  if (!area) return res.status(400).json({ error: ERRO_SETOR });
  const setoresAdicionais = await resolverSetoresAdicionais(
    body.additional_areas ?? body.setoresAdicionais, area
  );
  if (!setoresAdicionais) return res.status(400).json({ error: ERRO_SETOR });
  if (!usuarioNoEscopo(req, { login, area, additional_areas: setoresAdicionais })) {
    return res.status(403).json({ error: ERRO_SETOR_USUARIO });
  }

  const passwordHash = await hashPassword(password);
  const { rows } = await pool.query(
    `INSERT INTO app_users
       (id, login, password_hash, name, area, signature_profile, access_level,
        can_sign, screen_permissions, active, additional_areas)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (login) DO NOTHING
     RETURNING id, login, name, area, additional_areas, signature_profile, access_level, can_sign,
               screen_permissions, active`,
    [`user-${randomUUID()}`, login, passwordHash, name, area, signatureProfile, accessLevel,
      Boolean(body.can_sign ?? body.podeAssinar), permissions, body.active ?? body.ativo ?? true,
      setoresAdicionais]
  );
  if (!rows[0]) return res.status(409).json({ error: 'Já existe um usuário com este login.' });
  res.status(201).json(rows[0]);
});

api.put('/users/:id', permitir('EDITAR_USUARIO'), exigirSupervisor, async (req, res) => {
  const body = req.body || {};
  let login = String(body.login || '').trim().toUpperCase();
  const name = String(body.name ?? body.nome ?? '').trim();
  const areaInformada = String(body.area ?? body.setor ?? '').trim();
  const signatureProfile = body.signature_profile ?? body.perfil;
  let accessLevel = body.access_level ?? body.accessLevel;
  let permissions = body.screen_permissions ?? body.permissions;
  let active = body.active ?? body.ativo;
  let canSign = Boolean(body.can_sign ?? body.podeAssinar);
  const password = body.password || null;

  if (!login || !name || !areaInformada || !['TITULAR', 'AUXILIAR'].includes(signatureProfile) ||
      !['OPERADOR', 'SUPERVISOR'].includes(accessLevel) || !validarPermissoes(permissions) ||
      (password !== null && (typeof password !== 'string' || password.length < 12))) {
    return res.status(400).json({ error: 'Dados inválidos. Se informada, a senha deve ter ao menos 12 caracteres.' });
  }
  const area = await resolverSetor(areaInformada, { exigirAtivo: false });
  if (!area) return res.status(400).json({ error: ERRO_SETOR });
  const setoresAdicionais = await resolverSetoresAdicionais(
    body.additional_areas ?? body.setoresAdicionais, area, { exigirAtivo: false }
  );
  if (!setoresAdicionais) return res.status(400).json({ error: ERRO_SETOR });

  const targetResult = await pool.query(
    'SELECT id, login, area, additional_areas, access_level, active FROM app_users WHERE id = $1',
    [req.params.id]
  );
  const target = targetResult.rows[0];
  if (!target || !usuarioNoEscopo(req, target)) return res.status(404).json({ error: 'Usuário não encontrado.' });
  if (target.login !== 'ADMIN' && !usuarioNoEscopo(req, { login, area, additional_areas: setoresAdicionais })) {
    return res.status(403).json({ error: ERRO_SETOR_USUARIO });
  }
  if (target.login === 'ADMIN') {
    login = 'ADMIN';
    accessLevel = 'SUPERVISOR';
    permissions = TODAS_PERMISSOES;
    active = target.active;
    canSign = true;
  }
  if (target.id === req.user.id && target.login !== 'ADMIN' &&
      (accessLevel !== target.access_level || (active ?? true) !== target.active)) {
    return res.status(400).json({ error: 'Não é permitido alterar o próprio nível de acesso ou inativar a própria conta.' });
  }

  if (target.login !== 'ADMIN' && target.access_level === 'SUPERVISOR' &&
      (accessLevel !== 'SUPERVISOR' || !(active ?? true))) {
    const { rows: supervisors } = await pool.query(
      `SELECT COUNT(*)::integer AS total
       FROM app_users WHERE access_level = 'SUPERVISOR' AND active = TRUE AND id <> $1`,
      [target.id]
    );
    if (supervisors[0].total === 0) {
      return res.status(409).json({ error: 'Não é possível remover o último supervisor ativo.' });
    }
  }

  const passwordHash = password ? await hashPassword(password) : null;
  const { rows } = await pool.query(
    `UPDATE app_users
     SET login = $2, name = $3, area = $4, signature_profile = $5, access_level = $6,
         can_sign = $7, screen_permissions = $8, active = $9,
         password_hash = COALESCE($10, password_hash), additional_areas = $11, updated_at = NOW()
     WHERE id = $1
     RETURNING id, login, name, area, additional_areas, signature_profile, access_level, can_sign,
               screen_permissions, active`,
    [target.id, login, name, area, signatureProfile, accessLevel,
      canSign, permissions, active ?? target.active,
      passwordHash, setoresAdicionais]
  );
  res.json(rows[0]);
});

api.delete('/users/:id', permitir('EXCLUIR_USUARIO'), exigirSupervisor, async (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: 'Não é permitido excluir o próprio usuário.' });
  }
  const targetResult = await pool.query(
    'SELECT id, login, area, additional_areas, access_level, active FROM app_users WHERE id = $1',
    [req.params.id]
  );
  const target = targetResult.rows[0];
  if (!target || !usuarioNoEscopo(req, target)) return res.status(404).json({ error: 'Usuário não encontrado.' });
  if (target.login === 'ADMIN') {
    return res.status(409).json({ error: 'O usuário administrador principal não pode ser excluído.' });
  }
  if (target.access_level === 'SUPERVISOR' && target.active) {
    const { rows: supervisors } = await pool.query(
      `SELECT COUNT(*)::integer AS total
       FROM app_users WHERE access_level = 'SUPERVISOR' AND active = TRUE AND id <> $1`,
      [target.id]
    );
    if (supervisors[0].total === 0) {
      return res.status(409).json({ error: 'Não é possível excluir o último supervisor ativo.' });
    }
  }
  await pool.query('DELETE FROM app_users WHERE id = $1', [target.id]);
  res.status(204).end();
});

api.get('/managers', permitir(
  'GESTORES_AREA', 'RESPONDER_CHECKLIST', 'ORDENS_SERVICO', 'EDITAR_GESTOR', 'EXCLUIR_GESTOR'
), async (req, res) => {
  const values = [];
  const where = req.user.veTodosSetores
    ? ''
    : (values.push(req.user.areas), 'WHERE UPPER(BTRIM(area)) = ANY($1::text[])');
  const { rows } = await pool.query(
    `SELECT id, name, area, email, whatsapp, active
     FROM area_managers ${where} ORDER BY name`,
    values
  );
  res.json(rows);
});

api.post('/managers', permitir('GESTORES_AREA'), async (req, res) => {
  const body = req.body || {};
  const name = body.name ?? body.nome;
  const id = body.id || `manager-${randomUUID()}`;
  if (!name || !body.area || !body.email || !body.whatsapp) {
    return res.status(400).json({ error: 'Dados do gestor incompletos ou inválidos.' });
  }
  const area = await resolverSetor(body.area);
  if (!area) return res.status(400).json({ error: ERRO_SETOR });
  if (!usuarioTemSetor(req.user, area)) {
    return res.status(403).json({ error: 'Sem permissão para alterar gestores de outra área.' });
  }
  const { rows } = await pool.query(
    `INSERT INTO area_managers (id, name, area, email, whatsapp, active)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (id) DO NOTHING
     RETURNING id, name, area, email, whatsapp, active`,
    [id, name, area, body.email, body.whatsapp, body.active ?? body.ativo ?? true]
  );
  if (!rows[0]) return res.status(409).json({ error: 'Já existe um gestor com este identificador.' });
  res.status(201).json(rows[0]);
});

api.put('/managers/:id', permitir('EDITAR_GESTOR'), async (req, res) => {
  const body = req.body || {};
  const name = body.name ?? body.nome;
  if (!req.params.id || !name || !body.area || !body.email || !body.whatsapp) {
    return res.status(400).json({ error: 'Dados do gestor incompletos ou inválidos.' });
  }
  const area = await resolverSetor(body.area, { exigirAtivo: false });
  if (!area) return res.status(400).json({ error: ERRO_SETOR });
  if (!usuarioTemSetor(req.user, area)) {
    return res.status(403).json({ error: 'Sem permissão para alterar gestores de outra área.' });
  }
  const { rows } = await pool.query(
    `UPDATE area_managers
     SET name = $2, area = $3, email = $4, whatsapp = $5, active = $6, updated_at = NOW()
     WHERE id = $1 AND ($7::boolean OR UPPER(BTRIM(area)) = ANY($8::text[]))
     RETURNING id, name, area, email, whatsapp, active`,
    [req.params.id, name, area, body.email, body.whatsapp,
      body.active ?? body.ativo ?? true, req.user.veTodosSetores, req.user.areas]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Gestor não encontrado para esta área.' });
  res.json(rows[0]);
});

api.delete('/managers/:id', permitir('EXCLUIR_GESTOR'), async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM area_managers
     WHERE id = $1 AND ($2::boolean OR UPPER(BTRIM(area)) = ANY($3::text[]))`,
    [req.params.id, req.user.veTodosSetores, req.user.areas]
  );
  if (!rowCount) return res.status(404).json({ error: 'Gestor não encontrado.' });
  res.status(204).end();
});

// ---- Equipamentos (TAG lida pelo QR, checklist de pré-uso, bloqueio e liberação) ----
const COLUNAS_EQUIPAMENTO = `id, tag, description, area, location, model, serial_number, checklist_code,
  status, blocked_reason, blocked_at, blocked_by, blocked_inspection_id, active, created_at, updated_at`;

// Filtro por setor do usuário (o ADMIN vê todos). "posicao" é o número do parâmetro.
function escopoSetorUsuario(req, coluna, posicao) {
  return req.user.veTodosSetores
    ? ''
    : `AND UPPER(BTRIM(${coluna})) = ANY($${posicao}::text[])`;
}

async function nomeCompletoDoUsuario(req) {
  const { rows } = await pool.query('SELECT name FROM app_users WHERE id = $1', [req.user.id]);
  return normalizarNomeSetor(rows[0]?.name) || req.user.login;
}

async function equipamentoNoEscopo(req, id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${COLUNAS_EQUIPAMENTO} FROM assets WHERE id = $1 ${escopoSetorUsuario(req, 'area', 2)}`,
    req.user.veTodosSetores ? [id] : [id, req.user.areas]
  );
  return rows[0] || null;
}

// Valida o corpo do cadastro/edição. Devolve { erro } ou { dados }.
async function dadosDoEquipamento(req, body, { exigirSetorAtivo }) {
  const tag = normalizarNomeSetor(body.tag);
  const description = normalizarNomeSetor(body.description ?? body.descricao);
  if (!tag || tag.length > 40 || !/^[A-Z0-9][A-Z0-9 ._/-]*$/.test(tag)) {
    return { erro: 'Informe a TAG (até 40 caracteres: letras, números, espaço, ponto, hífen, barra ou sublinhado).' };
  }
  if (!description) return { erro: 'Informe a descrição do equipamento.' };
  const area = await resolverSetor(body.area ?? body.setor, { exigirAtivo: exigirSetorAtivo });
  if (!area) return { erro: ERRO_SETOR };
  if (!usuarioTemSetor(req.user, area)) return { erro: 'Sem permissão para equipamentos de outro setor.', status: 403 };

  let checklistCode = String(body.checklist_code ?? body.checklistCodigo ?? '').trim() || null;
  if (checklistCode) {
    const { rows } = await pool.query(
      'SELECT code FROM checklists WHERE code = $1 AND UPPER(BTRIM(area)) = UPPER(BTRIM($2))',
      [checklistCode, area]
    );
    if (!rows[0]) return { erro: 'O checklist escolhido não existe ou é de outro setor.' };
    checklistCode = rows[0].code;
  }
  return {
    dados: {
      tag, description, area, checklistCode,
      location: normalizarNomeSetor(body.location ?? body.local),
      model: normalizarNomeSetor(body.model ?? body.modelo),
      serialNumber: normalizarNomeSetor(body.serial_number ?? body.numeroSerie),
      active: body.active ?? body.ativo ?? true
    }
  };
}

const PERMISSOES_VER_EQUIPAMENTO = [
  'EQUIPAMENTOS', 'RESPONDER_CHECKLIST', 'EDITAR_EQUIPAMENTO', 'EXCLUIR_EQUIPAMENTO', 'LIBERAR_EQUIPAMENTO'
];

api.get('/assets', permitir(...PERMISSOES_VER_EQUIPAMENTO), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLUNAS_EQUIPAMENTO} FROM assets WHERE TRUE ${escopoSetorUsuario(req, 'area', 1)} ORDER BY tag`,
    req.user.veTodosSetores ? [] : [req.user.areas]
  );
  res.json(rows);
});

api.get('/assets/:id/events', permitir(...PERMISSOES_VER_EQUIPAMENTO), async (req, res) => {
  if (!(await equipamentoNoEscopo(req, req.params.id))) {
    return res.status(404).json({ error: 'Equipamento não encontrado.' });
  }
  const { rows } = await pool.query(
    `SELECT id, event_type, description, user_name, inspection_id, created_at
     FROM asset_events WHERE asset_id = $1 ORDER BY created_at DESC, id DESC LIMIT 200`,
    [req.params.id]
  );
  res.json(rows);
});

api.post('/assets', permitir('EQUIPAMENTOS'), async (req, res) => {
  const { erro, status, dados } = await dadosDoEquipamento(req, req.body || {}, { exigirSetorAtivo: true });
  if (erro) return res.status(status || 400).json({ error: erro });
  const id = `asset-${randomUUID()}`;
  const usuario = await nomeCompletoDoUsuario(req);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO assets (id, tag, description, area, location, model, serial_number, checklist_code, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (tag) DO NOTHING
       RETURNING ${COLUNAS_EQUIPAMENTO}`,
      [id, dados.tag, dados.description, dados.area, dados.location, dados.model,
        dados.serialNumber, dados.checklistCode, Boolean(dados.active)]
    );
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Já existe um equipamento com a TAG ${dados.tag}.` });
    }
    await client.query(
      `INSERT INTO asset_events (asset_id, event_type, description, user_name)
       VALUES ($1, 'CADASTRO', $2, $3)`,
      [id, `Equipamento ${dados.tag} cadastrado.`, usuario]
    );
    await client.query('COMMIT');
    res.status(201).json(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

// Edita os dados cadastrais. Bloqueio e liberação têm rotas próprias.
api.put('/assets/:id', permitir('EDITAR_EQUIPAMENTO'), async (req, res) => {
  if (!(await equipamentoNoEscopo(req, req.params.id))) {
    return res.status(404).json({ error: 'Equipamento não encontrado.' });
  }
  const { erro, status, dados } = await dadosDoEquipamento(req, req.body || {}, { exigirSetorAtivo: false });
  if (erro) return res.status(status || 400).json({ error: erro });
  try {
    const { rows } = await pool.query(
      `UPDATE assets
       SET tag = $2, description = $3, area = $4, location = $5, model = $6, serial_number = $7,
           checklist_code = $8, active = $9, updated_at = NOW()
       WHERE id = $1
       RETURNING ${COLUNAS_EQUIPAMENTO}`,
      [req.params.id, dados.tag, dados.description, dados.area, dados.location, dados.model,
        dados.serialNumber, dados.checklistCode, Boolean(dados.active)]
    );
    res.json(rows[0]);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: `Já existe um equipamento com a TAG ${dados.tag}.` });
    throw error;
  }
});

api.delete('/assets/:id', permitir('EXCLUIR_EQUIPAMENTO'), async (req, res) => {
  if (!(await equipamentoNoEscopo(req, req.params.id))) {
    return res.status(404).json({ error: 'Equipamento não encontrado.' });
  }
  await pool.query('DELETE FROM assets WHERE id = $1', [req.params.id]);
  res.status(204).end();
});

// Bloqueio manual (ex.: quebra percebida fora do checklist). Bloquear é permitido
// a quem cadastra, edita ou libera equipamentos.
api.post('/assets/:id/block', permitir('EQUIPAMENTOS', 'EDITAR_EQUIPAMENTO', 'LIBERAR_EQUIPAMENTO'), async (req, res) => {
  const motivo = normalizarNomeSetor(req.body?.reason ?? req.body?.motivo);
  if (motivo.length < 5) return res.status(400).json({ error: 'Informe o motivo do bloqueio (mínimo 5 caracteres).' });
  return alterarSituacaoEquipamento(req, res, 'BLOQUEADO', motivo);
});

// Liberação: só quem tem LIBERAR_EQUIPAMENTO, sempre com o motivo (ex.: "PNEU TROCADO, OS-2026-00012").
api.post('/assets/:id/release', permitir('LIBERAR_EQUIPAMENTO'), async (req, res) => {
  const motivo = normalizarNomeSetor(req.body?.reason ?? req.body?.motivo);
  if (motivo.length < 5) return res.status(400).json({ error: 'Informe o motivo da liberação (mínimo 5 caracteres).' });
  return alterarSituacaoEquipamento(req, res, 'LIBERADO', motivo);
});

async function alterarSituacaoEquipamento(req, res, novaSituacao, motivo) {
  const usuario = await nomeCompletoDoUsuario(req);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const equipamento = await equipamentoNoEscopo(req, req.params.id, client);
    if (!equipamento) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Equipamento não encontrado.' });
    }
    if (equipamento.status === novaSituacao) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: novaSituacao === 'BLOQUEADO' ? 'O equipamento já está bloqueado.' : 'O equipamento já está liberado.'
      });
    }
    const { rows } = novaSituacao === 'BLOQUEADO'
      ? await client.query(
        `UPDATE assets SET status = 'BLOQUEADO', blocked_reason = $2, blocked_at = NOW(), blocked_by = $3,
           blocked_inspection_id = NULL, updated_at = NOW()
         WHERE id = $1 RETURNING ${COLUNAS_EQUIPAMENTO}`,
        [equipamento.id, motivo, usuario])
      : await client.query(
        `UPDATE assets SET status = 'LIBERADO', blocked_reason = NULL, blocked_at = NULL, blocked_by = NULL,
           blocked_inspection_id = NULL, updated_at = NOW()
         WHERE id = $1 RETURNING ${COLUNAS_EQUIPAMENTO}`,
        [equipamento.id]);
    await client.query(
      `INSERT INTO asset_events (asset_id, event_type, description, user_name)
       VALUES ($1, $2, $3, $4)`,
      [equipamento.id, novaSituacao === 'BLOQUEADO' ? 'BLOQUEIO' : 'LIBERACAO',
        `${novaSituacao === 'BLOQUEADO' ? 'Bloqueio manual' : 'Liberado'}: ${motivo}`, usuario]
    );
    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

api.get('/service-orders', permitir('ORDENS_SERVICO', 'EDITAR_OS', 'EXCLUIR_OS'), async (req, res) => {
  const values = [];
  const where = req.user.veTodosSetores
    ? ''
    : (values.push(req.user.areas), 'WHERE UPPER(BTRIM(orders.area)) = ANY($1::text[])');
  const { rows } = await pool.query(
    `SELECT orders.*, orders.irregularity AS irregularidade, assets.tag AS asset_tag,
       EXISTS (SELECT 1 FROM service_order_photos photos
               WHERE photos.service_order_id = orders.id AND photos.photo_kind = 'antes') AS has_photo_before,
       EXISTS (SELECT 1 FROM service_order_photos photos
               WHERE photos.service_order_id = orders.id AND photos.photo_kind = 'depois') AS has_photo_after,
       (SELECT jobs.last_error FROM notification_jobs jobs
        WHERE jobs.dedupe_key = 'OS_OPENED:' || orders.id::text) AS notification_error
     FROM service_orders orders
     LEFT JOIN assets ON assets.id = orders.asset_id
     ${where}
     ORDER BY orders.opened_at DESC`,
    values
  );
  res.json(rows);
});

const FUSO_HORARIO = process.env.APP_TIMEZONE || 'America/Sao_Paulo';

function textoPreenchido(valor) {
  return valor !== undefined && valor !== null && String(valor).trim() !== '';
}

// Próximo número OS-AAAA-NNNNN (dentro da transação de quem cria a OS).
async function reservarNumeroOs(client, year) {
  const counter = await client.query(
    `INSERT INTO service_order_counters (year, last_number)
     VALUES ($1,
       COALESCE((
         SELECT MAX((regexp_match(number, '([0-9]+)$'))[1]::integer)
         FROM service_orders
         WHERE number LIKE $2 AND number ~ '^[A-Z]+-[0-9]{4}-[0-9]+$'
       ), 0) + 1)
     ON CONFLICT (year) DO UPDATE
         SET last_number = GREATEST(
           service_order_counters.last_number,
           COALESCE((
             SELECT MAX((regexp_match(number, '([0-9]+)$'))[1]::integer)
             FROM service_orders
             WHERE number LIKE $2 AND number ~ '^[A-Z]+-[0-9]{4}-[0-9]+$'
           ), 0)
         ) + 1
       RETURNING last_number`,
    [year, `OS-${year}-%`]
  );
  return `OS-${year}-${String(counter.rows[0].last_number).padStart(5, '0')}`;
}

api.post('/service-orders', permitir('ORDENS_SERVICO', 'RESPONDER_CHECKLIST'), async (req, res) => {
  const body = req.body || {};
  const origem = body.origem === 'AVULSA' ? 'AVULSA' : 'CHECKLIST';
  // OS de checklist precisa do item que gerou a não conformidade; a avulsa, do local/equipamento.
  const required = origem === 'AVULSA'
    ? [body.id, body.local, body.irregularidade, body.correcaoSolicitada, body.area,
      body.gestorId, body.solicitante, body.abertaEm, body.status]
    : [body.id, body.codigoChecklist, body.descricaoChecklist, body.item, body.pergunta,
      body.resposta, body.irregularidade, body.correcaoSolicitada, body.area,
      body.gestorId, body.solicitante, body.abertaEm, body.status];
  if (!required.every(textoPreenchido) ||
      !Array.isArray(body.historico) || !['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA'].includes(body.status)) {
    return res.status(400).json({ error: 'Dados da ordem de serviço incompletos ou inválidos.' });
  }
  const criticidade = textoPreenchido(body.criticidade) ? String(body.criticidade).toUpperCase() : null;
  if (criticidade && !CRITICIDADES.includes(criticidade)) {
    return res.status(400).json({ error: 'Criticidade inválida. Use BAIXA, MEDIA, ALTA ou CRITICA.' });
  }
  const area = await resolverSetor(body.area, { exigirAtivo: false });
  if (!area) return res.status(400).json({ error: ERRO_SETOR });
  if (!usuarioTemSetor(req.user, area)) {
    return res.status(403).json({ error: 'Sem permissão para abrir OS em outra área.' });
  }
  // Idempotente: a fila offline pode reenviar a mesma OS.
  const osExistente = await pool.query('SELECT * FROM service_orders WHERE id = $1', [body.id]);
  if (osExistente.rows[0]) {
    if (!usuarioTemSetor(req.user, osExistente.rows[0].area)) {
      return res.status(409).json({ error: 'Já existe outra OS com este identificador.' });
    }
    return res.status(200).json({ ...osExistente.rows[0], already_saved: true });
  }
  const managerResult = await pool.query(
    `SELECT id, name, email, whatsapp
     FROM area_managers
     WHERE id = $1 AND UPPER(BTRIM(area)) = UPPER(BTRIM($2)) AND active = TRUE`,
    [body.gestorId, area]
  );
  const manager = managerResult.rows[0];
  if (!manager) return res.status(400).json({ error: 'Gestor ativo da área não encontrado.' });

  const openedAt = new Date(body.abertaEm);
  if (Number.isNaN(openedAt.getTime())) {
    return res.status(400).json({ error: 'Data de abertura da OS inválida.' });
  }
  // Equipamento da OS (pré-uso ou OS avulsa): alimenta MTBF/MTTR. Precisa ser do mesmo setor.
  let equipamentoDaOs = null;
  if (textoPreenchido(body.equipamentoId)) {
    equipamentoDaOs = await equipamentoNoEscopo(req, String(body.equipamentoId));
    if (!equipamentoDaOs || normalizarNomeSetor(equipamentoDaOs.area) !== normalizarNomeSetor(area)) {
      return res.status(400).json({ error: 'Equipamento não encontrado no setor da OS.' });
    }
  }

  // Sem prazo informado, a criticidade define o prazo conforme a configuração do setor.
  const historico = [...body.historico];
  let prazo = body.prazoCorrecao || null;
  let prazoInformadoPor = body.informadoPor || null;
  if (!prazo && criticidade) {
    const { rows: setorRows } = await pool.query(
      `SELECT ${COLUNA_PRAZO_POR_CRITICIDADE[criticidade]} AS dias FROM areas WHERE name = $1`,
      [area]
    );
    const dias = Number(setorRows[0]?.dias);
    if (Number.isInteger(dias)) {
      prazo = dataLocalMaisDias(openedAt, dias, FUSO_HORARIO);
      prazoInformadoPor = `AUTOMÁTICO (CRITICIDADE ${criticidade})`;
      const [ano, mes, dia] = prazo.split('-');
      historico.push({
        id: `evento-${randomUUID()}`,
        data: new Date().toISOString(),
        autor: 'SISTEMA',
        tipo: 'PRAZO',
        descricao: `Prazo definido automaticamente pela criticidade ${criticidade} (${dias} dia(s)): ${dia}/${mes}/${ano}.`
      });
    }
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const number = await reservarNumeroOs(client, openedAt.getUTCFullYear());
    const { rows } = await client.query(
      `INSERT INTO service_orders
        (id, number, inspection_id, checklist_code, checklist_description, checklist_revision,
         item_code, question, answer, irregularity, requested_correction, area,
         manager_id, manager_name, manager_email, manager_whatsapp, requester, opened_at,
         correction_deadline, deadline_reported_by, completed_at, status,
         notification_status, history, observations, origin, criticality, location, asset_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
         $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29)
       RETURNING *`,
      [body.id, number, origem === 'AVULSA' ? null : body.inspecaoId || null,
        origem === 'AVULSA' ? '' : body.codigoChecklist,
        origem === 'AVULSA' ? '' : body.descricaoChecklist,
        origem === 'AVULSA' ? '' : body.revisaoChecklist || '',
        origem === 'AVULSA' ? '' : body.item,
        origem === 'AVULSA' ? '' : body.pergunta,
        origem === 'AVULSA' ? '' : body.resposta,
        body.irregularidade, body.correcaoSolicitada, area,
        manager.id, manager.name, manager.email, manager.whatsapp, body.solicitante,
        openedAt.toISOString(), prazo, prazoInformadoPor,
        body.dataConclusao || null, body.status, body.notificacaoStatus || 'PENDENTE',
        JSON.stringify(historico), body.observacoes || '', origem, criticidade,
        String(body.local || '').trim(), equipamentoDaOs?.id || null]
    );
    await client.query(
      `INSERT INTO notification_jobs (service_order_id, job_type, dedupe_key)
       VALUES ($1, 'OS_OPENED', $2)
       ON CONFLICT (dedupe_key) DO NOTHING`,
      [body.id, `OS_OPENED:${body.id}`]
    );
    await client.query('COMMIT');
    res.status(201).json(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

api.post('/service-orders/:id/notifications/retry', permitir('ORDENS_SERVICO', 'RESPONDER_CHECKLIST'), async (req, res) => {
  const values = [req.params.id];
  let areaScope = '';
  if (!req.user.veTodosSetores) {
    values.push(req.user.areas);
    areaScope = `AND UPPER(BTRIM(area)) = ANY($${values.length}::text[])`;
  }
  const orderResult = await pool.query(
    `SELECT id FROM service_orders WHERE id = $1 ${areaScope}`,
    values
  );
  if (!orderResult.rows[0]) return res.status(404).json({ error: 'Ordem de serviço não encontrada.' });

  const dedupeKey = `OS_OPENED:${req.params.id}`;
  const { rows } = await pool.query(
    `INSERT INTO notification_jobs (service_order_id, job_type, dedupe_key)
     VALUES ($1, 'OS_OPENED', $2)
     ON CONFLICT (dedupe_key) DO UPDATE
       SET status = 'PENDING', attempts = 0, next_attempt_at = NOW(),
           processing_started_at = NULL, last_error = NULL, sent_at = NULL
       WHERE notification_jobs.status <> 'PROCESSING'
     RETURNING id`,
    [req.params.id, dedupeKey]
  );
  // Um e-mail já enviado pode ser reenviado (ex.: o gestor não recebeu); só não durante um envio.
  if (!rows[0]) return res.status(409).json({ error: 'O e-mail desta OS está sendo enviado agora. Aguarde um instante.' });

  await pool.query(
    `UPDATE service_orders
     SET notification_status = 'PENDENTE', updated_at = NOW()
     WHERE id = $1`,
    [req.params.id]
  );
  res.status(202).json({ queued: true });
});

api.patch('/service-orders/:id', permitir('EDITAR_OS'), async (req, res) => {
  const patch = req.body || {};
  const fields = [
    ['status', 'status'],
    ['notificacaoStatus', 'notification_status'],
    ['prazoCorrecao', 'correction_deadline'],
    ['informadoPor', 'deadline_reported_by'],
    ['dataConclusao', 'completed_at'],
    ['observacoes', 'observations'],
    ['historico', 'history'],
    ['criticidade', 'criticality']
  ];
  const assignments = [];
  const values = [];
  for (const [key, column] of fields) {
    if (!Object.hasOwn(patch, key)) continue;
    if (key === 'status' && !['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA'].includes(patch[key])) {
      return res.status(400).json({ error: 'Status da OS inválido.' });
    }
    if (key === 'notificacaoStatus' && !['PENDENTE', 'ENVIADA', 'FALHOU'].includes(patch[key])) {
      return res.status(400).json({ error: 'Status da notificação inválido.' });
    }
    if (key === 'historico' && !Array.isArray(patch[key])) {
      return res.status(400).json({ error: 'Histórico da OS inválido.' });
    }
    if (key === 'criticidade' && patch[key] !== null && !CRITICIDADES.includes(patch[key])) {
      return res.status(400).json({ error: 'Criticidade inválida. Use BAIXA, MEDIA, ALTA ou CRITICA.' });
    }
    values.push(key === 'historico' ? JSON.stringify(patch[key]) : patch[key]);
    assignments.push(`${column} = $${values.length}${key === 'historico' ? '::jsonb' : ''}`);
  }
  if (!assignments.length) return res.status(400).json({ error: 'Nenhuma alteração informada.' });

  const anterior = await pool.query('SELECT status FROM service_orders WHERE id = $1', [req.params.id]);
  values.push(req.params.id);
  let where = `id = $${values.length}`;
  if (!req.user.veTodosSetores) {
    values.push(req.user.areas);
    where += ` AND UPPER(BTRIM(area)) = ANY($${values.length}::text[])`;
  }
  const { rows } = await pool.query(
    `UPDATE service_orders SET ${assignments.join(', ')}, updated_at = NOW()
     WHERE ${where} RETURNING *`,
    values
  );
  if (!rows[0]) return res.status(404).json({ error: 'Ordem de serviço não encontrada.' });
  // Preventiva concluída: o plano conta o próximo intervalo a partir da data de conclusão.
  if (rows[0].plan_id && rows[0].status === 'CONCLUIDA' && anterior.rows[0]?.status !== 'CONCLUIDA') {
    await registrarExecucaoDoPlano(rows[0]);
  }
  res.json(rows[0]);
});

api.delete('/service-orders/:id', permitir('EXCLUIR_OS'), async (req, res) => {
  const values = [req.params.id];
  let where = 'id = $1';
  if (!req.user.veTodosSetores) {
    values.push(req.user.areas);
    where += ` AND UPPER(BTRIM(area)) = ANY($${values.length}::text[])`;
  }
  const { rowCount } = await pool.query(`DELETE FROM service_orders WHERE ${where}`, values);
  if (!rowCount) return res.status(404).json({ error: 'Ordem de serviço não encontrada.' });
  res.status(204).end();
});

// ---- Fotos da OS (antes = evidência da não conformidade; depois = correção) ----
const TIPOS_FOTO = new Set(['antes', 'depois']);
const TIPOS_IMAGEM = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function buscarOsNoEscopo(req, id) {
  const values = [id];
  let escopo = '';
  if (!req.user.veTodosSetores) {
    values.push(req.user.areas);
    escopo = `AND UPPER(BTRIM(area)) = ANY($${values.length}::text[])`;
  }
  const { rows } = await pool.query(`SELECT id FROM service_orders WHERE id = $1 ${escopo}`, values);
  return rows[0] || null;
}

api.get('/service-orders/:id/photos/:kind',
  permitir('ORDENS_SERVICO', 'RESPONDER_CHECKLIST', 'EDITAR_OS', 'EXCLUIR_OS'),
  async (req, res) => {
    if (!TIPOS_FOTO.has(req.params.kind)) return res.status(400).json({ error: 'Tipo de foto inválido.' });
    if (!(await buscarOsNoEscopo(req, req.params.id))) {
      return res.status(404).json({ error: 'Ordem de serviço não encontrada.' });
    }
    const { rows } = await pool.query(
      `SELECT mime_type, image_data FROM service_order_photos
       WHERE service_order_id = $1 AND photo_kind = $2`,
      [req.params.id, req.params.kind]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Foto não encontrada.' });
    res.set('Content-Type', rows[0].mime_type);
    res.send(rows[0].image_data);
  });

// A foto "antes" pode ser enviada por quem abre a OS (inspeção ou OS avulsa);
// a foto "depois" registra a correção e exige permissão de editar OS.
api.put('/service-orders/:id/photos/:kind',
  permitir('EDITAR_OS', 'RESPONDER_CHECKLIST', 'ORDENS_SERVICO'),
  express.raw({ type: [...TIPOS_IMAGEM], limit: '3mb' }),
  async (req, res) => {
    const tipoFoto = req.params.kind;
    if (!TIPOS_FOTO.has(tipoFoto)) return res.status(400).json({ error: 'Tipo de foto inválido.' });
    const podeEditarOs = req.user.login === 'ADMIN' || (req.user.screen_permissions || []).includes('EDITAR_OS');
    if (tipoFoto === 'depois' && !podeEditarOs) {
      return res.status(403).json({ error: 'Usuário sem permissão para registrar a foto da correção.' });
    }
    const mimeType = String(req.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!TIPOS_IMAGEM.has(mimeType) || !imagemValida(req.body, mimeType)) {
      return res.status(400).json({ error: 'Envie uma imagem JPEG, PNG ou WEBP de até 3 MB.' });
    }
    if (!(await buscarOsNoEscopo(req, req.params.id))) {
      return res.status(404).json({ error: 'Ordem de serviço não encontrada.' });
    }
    await pool.query(
      `INSERT INTO service_order_photos (id, service_order_id, photo_kind, mime_type, image_data)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (service_order_id, photo_kind)
       DO UPDATE SET mime_type = EXCLUDED.mime_type, image_data = EXCLUDED.image_data, created_at = NOW()`,
      [`photo-${randomUUID()}`, req.params.id, tipoFoto, mimeType, req.body]
    );
    await pool.query('UPDATE service_orders SET updated_at = NOW() WHERE id = $1', [req.params.id]);
    res.status(204).end();
  });

// ---- Manutenção preventiva ----
// Plano = equipamento + tarefa + intervalo em dias. Quando faltam "lead_days" para o vencimento,
// o servidor abre uma OS PREVENTIVA (uma por vez) para o gestor do setor do equipamento.
// Ao concluir a OS, o próximo vencimento passa a contar da data de conclusão.

const COLUNAS_PLANO = `plans.id, plans.asset_id, plans.title, plans.tasks, plans.interval_days, plans.lead_days,
  plans.next_due::text AS next_due, plans.last_done_at::text AS last_done_at, plans.manager_id,
  plans.criticality, plans.active, plans.generation_error, plans.created_at, plans.updated_at,
  assets.tag AS asset_tag, assets.description AS asset_description, assets.area AS area,
  assets.location AS asset_location, managers.name AS manager_name,
  (SELECT jsonb_build_object('id', orders.id, 'number', orders.number, 'status', orders.status,
          'deadline', orders.correction_deadline::text)
     FROM service_orders orders
    WHERE orders.plan_id = plans.id AND orders.status <> 'CONCLUIDA'
    ORDER BY orders.opened_at DESC LIMIT 1) AS open_order`;

const PERMISSOES_VER_PREVENTIVA = ['PREVENTIVA', 'EDITAR_PREVENTIVA', 'EXCLUIR_PREVENTIVA', 'INDICADORES_MANUTENCAO'];

function hojeLocal() {
  return dataLocalMaisDias(new Date(), 0, FUSO_HORARIO);
}

async function planoNoEscopo(req, id) {
  const values = [id];
  const escopo = req.user.veTodosSetores
    ? ''
    : (values.push(req.user.areas), 'AND UPPER(BTRIM(assets.area)) = ANY($2::text[])');
  const { rows } = await pool.query(
    `SELECT ${COLUNAS_PLANO}
     FROM maintenance_plans plans
     JOIN assets ON assets.id = plans.asset_id
     LEFT JOIN area_managers managers ON managers.id = plans.manager_id
     WHERE plans.id = $1 ${escopo}`,
    values
  );
  return rows[0] || null;
}

function dataValida(texto) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(texto || '')) && !Number.isNaN(Date.parse(`${texto}T00:00:00Z`));
}

// Valida o corpo do cadastro/edição do plano. Devolve { erro } ou { dados }.
async function dadosDoPlano(req, body) {
  const titulo = normalizarNomeSetor(body.title ?? body.titulo);
  const tarefas = String(body.tasks ?? body.tarefas ?? '').trim().toLocaleUpperCase('pt-BR');
  const intervalo = Number(body.interval_days ?? body.intervaloDias);
  const antecedencia = Number(body.lead_days ?? body.antecedenciaDias ?? 7);
  const proxima = String(body.next_due ?? body.proximaData ?? '');
  const criticidade = textoPreenchido(body.criticality ?? body.criticidade)
    ? String(body.criticality ?? body.criticidade).toUpperCase()
    : null;
  if (!titulo || titulo.length > 120) return { erro: 'Informe o título do plano (até 120 caracteres).' };
  if (!Number.isInteger(intervalo) || intervalo < 1 || intervalo > 3650) {
    return { erro: 'Intervalo inválido: informe de 1 a 3650 dias.' };
  }
  if (!Number.isInteger(antecedencia) || antecedencia < 0 || antecedencia > 365 || antecedencia >= intervalo) {
    return { erro: 'Antecedência inválida: de 0 a 365 dias e menor que o intervalo.' };
  }
  if (!dataValida(proxima)) return { erro: 'Informe a data da próxima execução.' };
  if (criticidade && !CRITICIDADES.includes(criticidade)) {
    return { erro: 'Criticidade inválida. Use BAIXA, MEDIA, ALTA ou CRITICA.' };
  }
  const equipamento = await equipamentoNoEscopo(req, String(body.asset_id ?? body.equipamentoId ?? ''));
  if (!equipamento) return { erro: 'Equipamento não encontrado nos seus setores.' };
  let gestorId = null;
  if (textoPreenchido(body.manager_id ?? body.gestorId)) {
    const { rows } = await pool.query(
      `SELECT id FROM area_managers
       WHERE id = $1 AND UPPER(BTRIM(area)) = UPPER(BTRIM($2)) AND active = TRUE`,
      [String(body.manager_id ?? body.gestorId), equipamento.area]
    );
    if (!rows[0]) return { erro: 'Gestor ativo do setor do equipamento não encontrado.' };
    gestorId = rows[0].id;
  }
  return {
    dados: {
      assetId: equipamento.id, titulo, tarefas, intervalo, antecedencia, proxima, criticidade, gestorId,
      ativo: body.active ?? body.ativo ?? true
    }
  };
}

api.get('/maintenance-plans', permitir(...PERMISSOES_VER_PREVENTIVA), async (req, res) => {
  const values = [];
  const escopo = req.user.veTodosSetores
    ? ''
    : (values.push(req.user.areas), 'WHERE UPPER(BTRIM(assets.area)) = ANY($1::text[])');
  const { rows } = await pool.query(
    `SELECT ${COLUNAS_PLANO}
     FROM maintenance_plans plans
     JOIN assets ON assets.id = plans.asset_id
     LEFT JOIN area_managers managers ON managers.id = plans.manager_id
     ${escopo}
     ORDER BY plans.active DESC, plans.next_due, assets.tag`,
    values
  );
  const hoje = hojeLocal();
  res.json(rows.map(plano => ({ ...plano, ...situacaoPlano(plano, hoje) })));
});

api.post('/maintenance-plans', permitir('PREVENTIVA'), async (req, res) => {
  const { erro, dados } = await dadosDoPlano(req, req.body || {});
  if (erro) return res.status(400).json({ error: erro });
  const id = `plano-${randomUUID()}`;
  await pool.query(
    `INSERT INTO maintenance_plans
       (id, asset_id, title, tasks, interval_days, lead_days, next_due, manager_id, criticality, active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [id, dados.assetId, dados.titulo, dados.tarefas, dados.intervalo, dados.antecedencia, dados.proxima,
      dados.gestorId, dados.criticidade, dados.ativo !== false]
  );
  await gerarOsPreventivas({ planoId: id });
  res.status(201).json(await planoNoEscopo(req, id));
});

api.put('/maintenance-plans/:id', permitir('EDITAR_PREVENTIVA'), async (req, res) => {
  if (!(await planoNoEscopo(req, req.params.id))) {
    return res.status(404).json({ error: 'Plano não encontrado.' });
  }
  const { erro, dados } = await dadosDoPlano(req, req.body || {});
  if (erro) return res.status(400).json({ error: erro });
  await pool.query(
    `UPDATE maintenance_plans
     SET asset_id = $2, title = $3, tasks = $4, interval_days = $5, lead_days = $6, next_due = $7,
         manager_id = $8, criticality = $9, active = $10, generation_error = NULL, updated_at = NOW()
     WHERE id = $1`,
    [req.params.id, dados.assetId, dados.titulo, dados.tarefas, dados.intervalo, dados.antecedencia,
      dados.proxima, dados.gestorId, dados.criticidade, dados.ativo !== false]
  );
  await gerarOsPreventivas({ planoId: req.params.id });
  res.json(await planoNoEscopo(req, req.params.id));
});

api.delete('/maintenance-plans/:id', permitir('EXCLUIR_PREVENTIVA'), async (req, res) => {
  if (!(await planoNoEscopo(req, req.params.id))) {
    return res.status(404).json({ error: 'Plano não encontrado.' });
  }
  // As OS já abertas pelo plano continuam existindo (plan_id vira NULL).
  await pool.query('DELETE FROM maintenance_plans WHERE id = $1', [req.params.id]);
  res.status(204).end();
});

// Gera agora as OS dos planos que já entraram na antecedência (o servidor também faz isso a cada hora).
api.post('/maintenance-plans/generate', permitir('PREVENTIVA', 'EDITAR_PREVENTIVA'), async (req, res) => {
  const areas = req.user.veTodosSetores ? null : req.user.areas;
  res.json(await gerarOsPreventivas({ areas }));
});

/**
 * Abre as OS preventivas devidas. Cada plano roda na sua transação; o índice único
 * service_orders_plano_aberto_idx impede duas OS abertas do mesmo plano.
 */
async function gerarOsPreventivas({ planoId = null, areas = null } = {}) {
  const hoje = hojeLocal();
  const values = [];
  const filtros = ['plans.active', 'assets.active'];
  if (planoId) filtros.push(`plans.id = $${values.push(planoId)}`);
  if (areas) filtros.push(`UPPER(BTRIM(assets.area)) = ANY($${values.push(areas)}::text[])`);
  const { rows: planos } = await pool.query(
    `SELECT ${COLUNAS_PLANO}
     FROM maintenance_plans plans
     JOIN assets ON assets.id = plans.asset_id
     LEFT JOIN area_managers managers ON managers.id = plans.manager_id
     WHERE ${filtros.join(' AND ')}`,
    values
  );
  const resultado = { geradas: [], falhas: [] };
  for (const plano of planos) {
    if (plano.open_order || !planoPrecisaDeOs(plano, hoje)) continue;
    try {
      const numero = await abrirOsPreventiva(plano);
      if (numero) resultado.geradas.push({ plano: plano.id, numero });
    } catch (error) {
      if (error.code === '23505') continue; // outra execução abriu a OS ao mesmo tempo
      console.error(`[preventiva] Falha ao abrir OS do plano ${plano.id}:`, error);
      resultado.falhas.push({ plano: plano.id, erro: 'Falha interna ao abrir a OS.' });
    }
  }
  return resultado;
}

async function abrirOsPreventiva(plano) {
  // Gestor do plano; sem ele, o primeiro gestor ativo do setor do equipamento.
  const { rows: gestores } = await pool.query(
    `SELECT id, name, email, whatsapp FROM area_managers
     WHERE UPPER(BTRIM(area)) = UPPER(BTRIM($1)) AND active = TRUE
     ORDER BY (id = $2) DESC, name LIMIT 1`,
    [plano.area, plano.manager_id || '']
  );
  const gestor = gestores[0];
  if (!gestor) {
    await pool.query(
      `UPDATE maintenance_plans SET generation_error = $2, updated_at = NOW() WHERE id = $1`,
      [plano.id, `Sem gestor ativo no setor ${plano.area} para receber a OS.`]
    );
    return null;
  }
  const agora = new Date();
  const id = `os-${randomUUID()}`;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const numero = await reservarNumeroOs(client, agora.getUTCFullYear());
    const local = `${plano.asset_tag} · ${plano.asset_description}`;
    const [ano, mes, dia] = plano.next_due.split('-');
    const historico = [{
      id: `evento-${randomUUID()}`,
      data: agora.toISOString(),
      autor: 'SISTEMA',
      tipo: 'ABERTURA',
      descricao: `OS preventiva aberta pelo plano "${plano.title}" (a cada ${plano.interval_days} dia(s)), vencimento ${dia}/${mes}/${ano}.`
    }];
    await client.query(
      `INSERT INTO service_orders
        (id, number, inspection_id, checklist_code, checklist_description, checklist_revision,
         item_code, question, answer, irregularity, requested_correction, area,
         manager_id, manager_name, manager_email, manager_whatsapp, requester, opened_at,
         correction_deadline, deadline_reported_by, completed_at, status,
         notification_status, history, observations, origin, criticality, location, asset_id, plan_id)
       VALUES ($1, $2, NULL, '', '', '', '', '', '', $3, $4, $5,
         $6, $7, $8, $9, 'SISTEMA (PLANO PREVENTIVO)', $10,
         $11, 'PLANO PREVENTIVO', NULL, 'PENDENTE',
         'PENDENTE', $12, '', 'PREVENTIVA', $13, $14, $15, $16)`,
      [id, numero, `MANUTENÇÃO PREVENTIVA: ${plano.title}`, plano.tasks || plano.title, plano.area,
        gestor.id, gestor.name, gestor.email, gestor.whatsapp, agora.toISOString(),
        plano.next_due, JSON.stringify(historico), plano.criticality, local, plano.asset_id, plano.id]
    );
    await client.query(
      `INSERT INTO notification_jobs (service_order_id, job_type, dedupe_key)
       VALUES ($1, 'OS_OPENED', $2)
       ON CONFLICT (dedupe_key) DO NOTHING`,
      [id, `OS_OPENED:${id}`]
    );
    await client.query(
      `UPDATE maintenance_plans SET generation_error = NULL, updated_at = NOW() WHERE id = $1`,
      [plano.id]
    );
    await client.query('COMMIT');
    return numero;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// OS preventiva concluída: registra a execução e calcula o próximo vencimento.
async function registrarExecucaoDoPlano(ordem) {
  const concluidaEm = ordem.completed_at ? new Date(ordem.completed_at) : new Date();
  const dataConclusao = dataLocalMaisDias(Number.isNaN(concluidaEm.getTime()) ? new Date() : concluidaEm, 0, FUSO_HORARIO);
  await pool.query(
    `UPDATE maintenance_plans
     SET last_done_at = $2::date, next_due = $2::date + interval_days, updated_at = NOW()
     WHERE id = $1`,
    [ordem.plan_id, dataConclusao]
  );
  void gerarOsPreventivas({ planoId: ordem.plan_id })
    .catch(error => console.error('[preventiva] Falha ao gerar a próxima OS:', error));
}

// ---- Indicadores de manutenção (OS, MTTR, MTBF, disponibilidade, preventivas) ----
api.get('/maintenance-indicators', permitir('INDICADORES_MANUTENCAO'), async (req, res) => {
  const periodo = String(req.query.period || '');
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periodo);
  const meses = Number(req.query.months || 1);
  if (!match || ![1, 3, 6, 12].includes(meses)) {
    return res.status(400).json({ error: 'Período inválido. Use period=AAAA-MM e months=1, 3, 6 ou 12.' });
  }
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const inicio = Date.UTC(ano, mes - meses, 1);
  const fim = Date.UTC(ano, mes, 1);
  const inicioTendencia = Date.UTC(ano, mes - 6, 1);
  const hoje = hojeLocal();
  const setor = textoPreenchido(req.query.area) ? normalizarNomeSetor(req.query.area) : null;
  if (setor && !usuarioTemSetor(req.user, setor)) {
    return res.status(403).json({ error: 'Sem permissão para ver indicadores deste setor.' });
  }

  const filtroSetor = (coluna, values) => {
    const partes = [];
    if (!req.user.veTodosSetores) partes.push(`UPPER(BTRIM(${coluna})) = ANY($${values.push(req.user.areas)}::text[])`);
    if (setor) partes.push(`UPPER(BTRIM(${coluna})) = $${values.push(setor)}`);
    return partes.length ? `AND ${partes.join(' AND ')}` : '';
  };

  // OS abertas no período (ou na tendência) e todas as que seguem em aberto.
  const valoresOs = [new Date(Math.min(inicio, inicioTendencia)).toISOString(), FUSO_HORARIO];
  const { rows: ordens } = await pool.query(
    `SELECT id, number, origin, status, area, criticality, asset_id, opened_at, completed_at,
            correction_deadline::text AS correction_deadline,
            to_char(completed_at AT TIME ZONE $2, 'YYYY-MM-DD') AS completed_date
     FROM service_orders
     WHERE (opened_at >= $1 OR completed_at >= $1 OR status <> 'CONCLUIDA') ${filtroSetor('area', valoresOs)}`,
    valoresOs
  );

  const valoresEquipamentos = [];
  const { rows: equipamentos } = await pool.query(
    `SELECT id, tag, description, area, status FROM assets
     WHERE active ${filtroSetor('area', valoresEquipamentos)}
     ORDER BY tag`,
    valoresEquipamentos
  );
  const ids = equipamentos.map(equipamento => equipamento.id);
  const { rows: eventos } = ids.length
    ? await pool.query(
      `SELECT asset_id, event_type, created_at FROM asset_events
       WHERE asset_id = ANY($1::text[]) AND event_type IN ('BLOQUEIO', 'LIBERACAO') AND created_at < $2
       ORDER BY created_at`,
      [ids, new Date(fim).toISOString()]
    )
    : { rows: [] };

  const ordensPorEquipamento = new Map();
  for (const ordem of ordens) {
    if (!ordem.asset_id) continue;
    if (!ordensPorEquipamento.has(ordem.asset_id)) ordensPorEquipamento.set(ordem.asset_id, []);
    ordensPorEquipamento.get(ordem.asset_id).push(ordem);
  }
  const eventosPorEquipamento = new Map();
  for (const evento of eventos) {
    if (!eventosPorEquipamento.has(evento.asset_id)) eventosPorEquipamento.set(evento.asset_id, []);
    eventosPorEquipamento.get(evento.asset_id).push(evento);
  }

  const porEquipamento = equipamentos.map(equipamento => ({
    id: equipamento.id,
    tag: equipamento.tag,
    descricao: equipamento.description,
    area: equipamento.area,
    situacao: equipamento.status,
    ...indicadoresEquipamento({
      inicio, fim,
      ordens: ordensPorEquipamento.get(equipamento.id) || [],
      eventos: eventosPorEquipamento.get(equipamento.id) || []
    })
  }));
  const comReparo = porEquipamento.filter(item => item.mttrHoras !== null);
  const totalFalhas = porEquipamento.reduce((total, item) => total + item.falhas, 0);
  const horasDisponiveis = porEquipamento.reduce((total, item) =>
    total + (item.disponibilidade ?? 0) * (fim - inicio) / 3600000, 0);

  const ordensDoPeriodo = ordens.filter(ordem => {
    const aberta = new Date(ordem.opened_at).getTime();
    const concluida = ordem.completed_at ? new Date(ordem.completed_at).getTime() : null;
    return (aberta >= inicio && aberta < fim) || (concluida !== null && concluida >= inicio && concluida < fim) ||
      ordem.status !== 'CONCLUIDA';
  });
  const resumo = resumoOrdens(ordensDoPeriodo, inicio, fim, hoje);

  const porSetor = [...new Set(ordensDoPeriodo.map(ordem => ordem.area))].sort().map(area => ({
    area,
    ...resumoOrdens(ordensDoPeriodo.filter(ordem => ordem.area === area), inicio, fim, hoje)
  }));

  // Tendência de 6 meses terminando no mês escolhido: abertas x concluídas e MTTR das corretivas.
  const porMes = Array.from({ length: 6 }, (_, indice) => {
    const inicioMes = Date.UTC(ano, mes - 6 + indice, 1);
    const fimMes = Date.UTC(ano, mes - 5 + indice, 1);
    const dentro = data => {
      const quando = new Date(data).getTime();
      return quando >= inicioMes && quando < fimMes;
    };
    const concluidas = ordens.filter(ordem => ordem.status === 'CONCLUIDA' && ordem.completed_at && dentro(ordem.completed_at));
    const reparos = concluidas.filter(ordem => ordem.origin !== 'PREVENTIVA');
    const data = new Date(inicioMes);
    return {
      periodo: `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}`,
      rotulo: new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(data).replace('.', ''),
      abertas: ordens.filter(ordem => dentro(ordem.opened_at)).length,
      concluidas: concluidas.length,
      mttrHoras: reparos.length
        ? reparos.reduce((total, ordem) => total + (new Date(ordem.completed_at) - new Date(ordem.opened_at)), 0) /
          reparos.length / 3600000
        : null
    };
  });

  const valoresPlanos = [];
  const { rows: planos } = await pool.query(
    `SELECT ${COLUNAS_PLANO}
     FROM maintenance_plans plans
     JOIN assets ON assets.id = plans.asset_id
     LEFT JOIN area_managers managers ON managers.id = plans.manager_id
     WHERE plans.active ${filtroSetor('assets.area', valoresPlanos)}
     ORDER BY plans.next_due`,
    valoresPlanos
  );
  const planosComSituacao = planos.map(plano => ({ ...plano, ...situacaoPlano(plano, hoje) }));

  res.json({
    periodo, meses, setor, hoje,
    resumo: {
      ...resumo,
      equipamentos: equipamentos.length,
      equipamentosBloqueados: equipamentos.filter(item => item.status === 'BLOQUEADO').length,
      falhas: totalFalhas,
      mttrHoras: comReparo.length
        ? comReparo.reduce((total, item) => total + item.mttrHoras * item.reparosConcluidos, 0) /
          comReparo.reduce((total, item) => total + item.reparosConcluidos, 0)
        : null,
      mtbfHoras: totalFalhas ? horasDisponiveis / totalFalhas : null,
      disponibilidade: porEquipamento.length
        ? porEquipamento.reduce((total, item) => total + (item.disponibilidade ?? 0), 0) / porEquipamento.length
        : null
    },
    porSetor,
    porMes,
    porEquipamento: porEquipamento.sort((a, b) =>
      (a.disponibilidade ?? 1) - (b.disponibilidade ?? 1) || b.falhas - a.falhas || a.tag.localeCompare(b.tag)),
    preventivas: {
      vencidas: planosComSituacao.filter(plano => plano.situacao === 'VENCIDO'),
      proximas: planosComSituacao.filter(plano => plano.situacao === 'PROXIMO'),
      total: planosComSituacao.length
    }
  });
});

api.get('/dashboard', permitir('DASHBOARD_METAS'), async (req, res) => {
  const periodo = String(req.query.period || '');
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periodo);
  if (!match) return res.status(400).json({ error: 'Período inválido. Use o formato AAAA-MM.' });

  const year = Number(match[1]);
  const month = Number(match[2]);
  const rangeStart = new Date(Date.UTC(year, month - 6, 1));
  const rangeEnd = new Date(Date.UTC(year, month, 1));

  const checklistValues = [];
  let checklistScope = '';
  if (!req.user.veTodosSetores) {
    checklistValues.push(req.user.areas);
    checklistScope = 'WHERE UPPER(BTRIM(area)) = ANY($1::text[])';
  }
  const checklistResult = await pool.query(
    `SELECT code, description, area, monthly_inspection_goal
     FROM checklists ${checklistScope}
     ORDER BY area, description`,
    checklistValues
  );

  const inspectionValues = [rangeStart.toISOString(), rangeEnd.toISOString()];
  let inspectionScope = 'WHERE executed_at >= $1 AND executed_at < $2';
  if (!req.user.veTodosSetores) {
    inspectionValues.push(req.user.areas);
    inspectionScope += ' AND UPPER(BTRIM(area)) = ANY($3::text[])';
  }
  const inspectionResult = await pool.query(
    `SELECT checklist_code, executed_at, responsible_name
     FROM inspections ${inspectionScope}
     ORDER BY executed_at`,
    inspectionValues
  );

  const checklists = checklistResult.rows.map(row => ({
    codigo: row.code,
    descricao: row.description,
    area: row.area || 'Área não definida',
    prevista: Number(row.monthly_inspection_goal) > 0 ? Number(row.monthly_inspection_goal) : null,
    realizada: 0,
    cumprimento: null,
    pendente: null
  }));
  const inspections = inspectionResult.rows.map(row => ({
    codigo: row.checklist_code,
    periodo: new Date(row.executed_at).toISOString().slice(0, 7),
    responsavel: row.responsible_name?.trim() || 'Responsável não identificado'
  }));
  const inspectionsOfPeriod = inspections.filter(row => row.periodo === periodo);
  const countsByChecklist = new Map();
  for (const inspection of inspectionsOfPeriod) {
    countsByChecklist.set(inspection.codigo, (countsByChecklist.get(inspection.codigo) || 0) + 1);
  }

  for (const checklist of checklists) {
    checklist.realizada = countsByChecklist.get(checklist.codigo) || 0;
    checklist.cumprimento = checklist.prevista
      ? checklist.realizada / checklist.prevista * 100
      : null;
    checklist.pendente = checklist.prevista
      ? Math.max(0, checklist.prevista - checklist.realizada)
      : null;
  }

  const checklistsComMeta = checklists.filter(checklist => checklist.prevista !== null);
  const quantidadePrevista = checklistsComMeta.reduce((total, checklist) => total + checklist.prevista, 0);
  const realizadasComMeta = checklistsComMeta.reduce((total, checklist) => total + checklist.realizada, 0);
  const responsaveis = new Map();
  for (const inspection of inspectionsOfPeriod) {
    responsaveis.set(inspection.responsavel, (responsaveis.get(inspection.responsavel) || 0) + 1);
  }

  const codigosComMeta = new Set(checklistsComMeta.map(checklist => checklist.codigo));
  const totalMensalPrevisto = checklistsComMeta.reduce((total, checklist) => total + checklist.prevista, 0);
  const porPeriodo = Array.from({ length: 6 }, (_, index) => {
    const data = new Date(Date.UTC(year, month - 6 + index, 1));
    const chave = `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}`;
    const realizadas = inspections.filter(row => row.periodo === chave && codigosComMeta.has(row.codigo)).length;
    return {
      periodo: chave,
      rotulo: new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
        .format(data).replace('.', ''),
      prevista: totalMensalPrevisto,
      realizada: realizadas
    };
  });

  res.json({
    periodo,
    quantidadePrevista,
    quantidadeRealizada: inspectionsOfPeriod.length,
    realizadasComMeta,
    percentualCumprimento: quantidadePrevista ? realizadasComMeta / quantidadePrevista * 100 : null,
    pendencias: checklistsComMeta.reduce((total, checklist) => total + checklist.pendente, 0),
    porChecklist: checklists,
    porResponsavel: [...responsaveis].map(([nome, realizada]) => ({
      nome,
      realizada,
      percentual: inspectionsOfPeriod.length ? realizada / inspectionsOfPeriod.length * 100 : 0
    })).sort((a, b) => b.realizada - a.realizada || a.nome.localeCompare(b.nome)),
    porPeriodo,
    semMeta: checklists.filter(checklist => checklist.prevista === null)
  });
});

app.use('/api', api);

app.use((err, req, res, next) => {
  console.error('[erro]', err);
  res.status(500).json({ error: 'erro interno' });
});

let processamentoNotificacoesAtivo = false;
let recuperacaoFilaConcluida = false;

async function executarWorkerNotificacoes() {
  if (processamentoNotificacoesAtivo) return;
  processamentoNotificacoesAtivo = true;
  try {
    if (!recuperacaoFilaConcluida) {
      await recuperarNotificacoesInterrompidas();
      recuperacaoFilaConcluida = true;
    }
    await processarFilaNotificacoes();
  } catch (error) {
    console.error('[email] Falha ao processar a fila de notificações:', error);
  } finally {
    processamentoNotificacoesAtivo = false;
  }
}

const server = app.listen(PORT, () => {
  console.log(`🚀 API em http://localhost:${PORT}`);
  if (!process.env.MAIL_HOST || !process.env.MAIL_USER || !process.env.MAIL_PASSWORD) {
    console.warn('[email] SMTP não configurado. Notificações de OS permanecerão pendentes.');
  }
  void executarWorkerNotificacoes();
});
const notificationTimer = setInterval(() => void executarWorkerNotificacoes(), 30_000);
notificationTimer.unref();

// Planos preventivos: abre as OS devidas ao iniciar e a cada hora.
async function executarGeradorPreventivas() {
  try {
    const { geradas } = await gerarOsPreventivas();
    if (geradas.length) console.log(`[preventiva] ${geradas.length} OS preventiva(s) aberta(s).`);
  } catch (error) {
    console.error('[preventiva] Falha ao gerar OS preventivas:', error);
  }
}
setTimeout(() => void executarGeradorPreventivas(), 15_000).unref();
const preventivaTimer = setInterval(() => void executarGeradorPreventivas(), 60 * 60 * 1000);
preventivaTimer.unref();

async function shutdown(sig) {
  console.log(`${sig} recebido, encerrando...`);
  clearInterval(notificationTimer);
  clearInterval(preventivaTimer);
  server.close(async () => {
    try { await closePool(); } finally { process.exit(0); }
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));