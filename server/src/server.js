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
  assinaturaValida, CRITICIDADES, dataLocalMaisDias, diasDePrazo, imagemValida, itensQueBloqueiam,
  normalizarNomeSetor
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
  'EQUIPAMENTOS', 'EDITAR_EQUIPAMENTO', 'EXCLUIR_EQUIPAMENTO', 'LIBERAR_EQUIPAMENTO'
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

    req.user = rows[0].login === 'ADMIN'
      ? { ...rows[0], access_level: 'SUPERVISOR', screen_permissions: TODAS_PERMISSOES }
      : rows[0];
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

// O usuário atua no setor principal e nos setores adicionais; supervisores, em todos.
function usuarioTemSetor(user, area) {
  if (user.access_level === 'SUPERVISOR') return true;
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
  const where = req.user.access_level === 'SUPERVISOR'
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
     WHERE code = $1 AND ($7 = 'SUPERVISOR' OR UPPER(BTRIM(area)) = ANY($8::text[]))
     RETURNING code, revision, description, area AS sector, monthly_inspection_goal, items, kind, require_signature`,
    [req.params.code, revision, description, area,
      Number(body.monthly_inspection_goal ?? body.metaInspecoesMensais) || 0,
      JSON.stringify(items), req.user.access_level, req.user.areas, tipoDoChecklist(body),
      exigeAssinatura(body)]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Checklist não encontrado para esta área.' });
  res.json(rows[0]);
});

api.delete('/checklists/:code', permitir('EXCLUIR_CHECKLIST'), async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM checklists
     WHERE code = $1 AND ($2 = 'SUPERVISOR' OR UPPER(BTRIM(area)) = ANY($3::text[]))`,
    [req.params.code, req.user.access_level, req.user.areas]
  );
  if (!rowCount) return res.status(404).json({ error: 'Checklist não encontrado.' });
  res.status(204).end();
});

api.get('/inspections', permitir('RESPONDER_CHECKLIST', 'DASHBOARD_METAS'), async (req, res) => {
  const values = [];
  const where = req.user.access_level === 'SUPERVISOR'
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
  const escopo = req.user.access_level === 'SUPERVISOR'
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
     WHERE code = $1 AND ($2 = 'SUPERVISOR' OR UPPER(BTRIM(area)) = ANY($3::text[]))`,
    [body.checklist_code, req.user.access_level, req.user.areas]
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
        req.user.access_level === 'SUPERVISOR' ? [assetId] : [assetId, req.user.areas]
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

api.get('/users', permitir('GERENCIAR_USUARIOS', 'EDITAR_USUARIO', 'EXCLUIR_USUARIO'), exigirSupervisor, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, login, name, area, additional_areas, signature_profile, access_level, can_sign,
            screen_permissions, active
     FROM app_users ORDER BY name, login`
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
    'SELECT id, login, access_level, active FROM app_users WHERE id = $1',
    [req.params.id]
  );
  const target = targetResult.rows[0];
  if (!target) return res.status(404).json({ error: 'Usuário não encontrado.' });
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
    'SELECT id, login, access_level, active FROM app_users WHERE id = $1',
    [req.params.id]
  );
  const target = targetResult.rows[0];
  if (!target) return res.status(404).json({ error: 'Usuário não encontrado.' });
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
  const where = req.user.access_level === 'SUPERVISOR'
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
     WHERE id = $1 AND ($7 = 'SUPERVISOR' OR UPPER(BTRIM(area)) = ANY($8::text[]))
     RETURNING id, name, area, email, whatsapp, active`,
    [req.params.id, name, area, body.email, body.whatsapp,
      body.active ?? body.ativo ?? true, req.user.access_level, req.user.areas]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Gestor não encontrado para esta área.' });
  res.json(rows[0]);
});

api.delete('/managers/:id', permitir('EXCLUIR_GESTOR'), async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM area_managers
     WHERE id = $1 AND ($2 = 'SUPERVISOR' OR UPPER(BTRIM(area)) = ANY($3::text[]))`,
    [req.params.id, req.user.access_level, req.user.areas]
  );
  if (!rowCount) return res.status(404).json({ error: 'Gestor não encontrado.' });
  res.status(204).end();
});

// ---- Equipamentos (TAG lida pelo QR, checklist de pré-uso, bloqueio e liberação) ----
const COLUNAS_EQUIPAMENTO = `id, tag, description, area, location, model, serial_number, checklist_code,
  status, blocked_reason, blocked_at, blocked_by, blocked_inspection_id, active, created_at, updated_at`;

// Filtro por setor do usuário (supervisores veem todos). "posicao" é o número do parâmetro.
function escopoSetorUsuario(req, coluna, posicao) {
  return req.user.access_level === 'SUPERVISOR'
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
    req.user.access_level === 'SUPERVISOR' ? [id] : [id, req.user.areas]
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
    req.user.access_level === 'SUPERVISOR' ? [] : [req.user.areas]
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
  const where = req.user.access_level === 'SUPERVISOR'
    ? ''
    : (values.push(req.user.areas), 'WHERE UPPER(BTRIM(orders.area)) = ANY($1::text[])');
  const { rows } = await pool.query(
    `SELECT orders.*, orders.irregularity AS irregularidade,
       EXISTS (SELECT 1 FROM service_order_photos photos
               WHERE photos.service_order_id = orders.id AND photos.photo_kind = 'antes') AS has_photo_before,
       EXISTS (SELECT 1 FROM service_order_photos photos
               WHERE photos.service_order_id = orders.id AND photos.photo_kind = 'depois') AS has_photo_after
     FROM service_orders orders ${where}
     ORDER BY orders.opened_at DESC`,
    values
  );
  res.json(rows);
});

const FUSO_HORARIO = process.env.APP_TIMEZONE || 'America/Sao_Paulo';

function textoPreenchido(valor) {
  return valor !== undefined && valor !== null && String(valor).trim() !== '';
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
    const year = openedAt.getUTCFullYear();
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
    const number = `OS-${year}-${String(counter.rows[0].last_number).padStart(5, '0')}`;
    const { rows } = await client.query(
      `INSERT INTO service_orders
        (id, number, inspection_id, checklist_code, checklist_description, checklist_revision,
         item_code, question, answer, irregularity, requested_correction, area,
         manager_id, manager_name, manager_email, manager_whatsapp, requester, opened_at,
         correction_deadline, deadline_reported_by, completed_at, status,
         notification_status, history, observations, origin, criticality, location)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
         $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28)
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
        String(body.local || '').trim()]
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
  if (req.user.access_level !== 'SUPERVISOR') {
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
       WHERE notification_jobs.status NOT IN ('PROCESSING', 'SENT')
     RETURNING id`,
    [req.params.id, dedupeKey]
  );
  if (!rows[0]) return res.status(409).json({ error: 'O envio já foi concluído ou está em processamento.' });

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

  values.push(req.params.id);
  let where = `id = $${values.length}`;
  if (req.user.access_level !== 'SUPERVISOR') {
    values.push(req.user.areas);
    where += ` AND UPPER(BTRIM(area)) = ANY($${values.length}::text[])`;
  }
  const { rows } = await pool.query(
    `UPDATE service_orders SET ${assignments.join(', ')}, updated_at = NOW()
     WHERE ${where} RETURNING *`,
    values
  );
  if (!rows[0]) return res.status(404).json({ error: 'Ordem de serviço não encontrada.' });
  res.json(rows[0]);
});

api.delete('/service-orders/:id', permitir('EXCLUIR_OS'), async (req, res) => {
  const values = [req.params.id];
  let where = 'id = $1';
  if (req.user.access_level !== 'SUPERVISOR') {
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
  if (req.user.access_level !== 'SUPERVISOR') {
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
  if (req.user.access_level !== 'SUPERVISOR') {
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
  if (req.user.access_level !== 'SUPERVISOR') {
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

async function shutdown(sig) {
  console.log(`${sig} recebido, encerrando...`);
  clearInterval(notificationTimer);
  server.close(async () => {
    try { await closePool(); } finally { process.exit(0); }
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));