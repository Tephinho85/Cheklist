import nodemailer from 'nodemailer';
import { pool } from './config.js';

const MAX_ATTEMPTS = 5;
const BATCH_SIZE = 10;

function getMailTransport() {
  const host = process.env.MAIL_HOST?.trim();
  const user = process.env.MAIL_USER?.trim();
  const password = process.env.MAIL_PASSWORD;
  if (!host || !user || !password) return null;
  const port = Number(process.env.MAIL_PORT || 587);
  const secure = String(process.env.MAIL_SECURE || '').toLowerCase() === 'true';

  // MAIL_TLS_REJECT_UNAUTHORIZED=false aceita o certificado do servidor de e-mail mesmo
  // vencido/inválido, apenas para o SMTP (sem afetar o banco e as demais conexões).
  const validarCertificado = String(process.env.MAIL_TLS_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false';

  return nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    auth: { user, pass: password },
    tls: { rejectUnauthorized: validarCertificado }
  });
}

function escaparHtml(valor) {
  return String(valor || '').replace(/[&<>"']/g, caractere => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[caractere]);
}

function formatarData(data) {
  return new Date(data).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

async function marcarEnvioConcluido(jobId, orderId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE notification_jobs
       SET status = 'SENT', sent_at = NOW(), processing_started_at = NULL, last_error = NULL
       WHERE id = $1`,
      [jobId]
    );
    await client.query(
      `UPDATE service_orders
       SET notification_status = 'ENVIADA', updated_at = NOW()
       WHERE id = $1`,
      [orderId]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function marcarFalhaEnvio(job, error) {
  const falhaFinal = job.attempts >= MAX_ATTEMPTS;
  const atrasoSegundos = Math.min(60 * 2 ** job.attempts, 60 * 60);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE notification_jobs
       SET status = $2,
           next_attempt_at = NOW() + ($3 * INTERVAL '1 second'),
           processing_started_at = NULL,
           last_error = LEFT($4, 1000)
       WHERE id = $1`,
      [job.id, falhaFinal ? 'FAILED' : 'PENDING', atrasoSegundos, String(error?.message || error)]
    );
    await client.query(
      `UPDATE service_orders
       SET notification_status = $2, updated_at = NOW()
       WHERE id = $1`,
      [job.service_order_id, falhaFinal ? 'FALHOU' : 'PENDENTE']
    );
    await client.query('COMMIT');
  } catch (updateError) {
    await client.query('ROLLBACK');
    throw updateError;
  } finally {
    client.release();
  }
}

const ROTULOS_CRITICIDADE = { BAIXA: 'Baixa', MEDIA: 'Média', ALTA: 'Alta', CRITICA: 'Crítica' };

// correction_deadline é DATE: o driver pode devolver Date (meia-noite local) ou texto AAAA-MM-DD.
function formatarPrazo(prazo) {
  const texto = prazo instanceof Date
    ? `${prazo.getFullYear()}-${String(prazo.getMonth() + 1).padStart(2, '0')}-${String(prazo.getDate()).padStart(2, '0')}`
    : String(prazo).slice(0, 10);
  const [ano, mes, dia] = texto.split('-');
  return `${dia}/${mes}/${ano}`;
}

async function enviarEmail(transport, order) {
  const remetente = process.env.MAIL_FROM?.trim() ||
    `"Protheus 12 no-reply" <${process.env.MAIL_FROM_ADDRESS?.trim() || process.env.MAIL_USER.trim()}>`;
  const subject = `Nova Ordem de Serviço ${order.number} - ${order.area}`;
  const origem = order.origin === 'PREVENTIVA'
    ? [['Origem', 'Manutenção preventiva (plano)'], ['Equipamento', order.location]]
    : order.origin === 'AVULSA'
    ? [['Origem', 'OS avulsa (corretiva)'], ['Local / equipamento', order.location]]
    : [
      ['Checklist', `${order.checklist_code} - ${order.checklist_description}`],
      ['Item', `${order.item_code} - ${order.question}`]
    ];
  const fields = [
    ['Número da OS', order.number],
    ...origem,
    ['Área', order.area],
    ['Criticidade', order.criticality ? ROTULOS_CRITICIDADE[order.criticality] : 'Não informada'],
    ['Prazo para correção', order.correction_deadline ? formatarPrazo(order.correction_deadline) : 'A definir pelo gestor'],
    ['Responsável', order.manager_name],
    ['Irregularidade', order.irregularity],
    ['Correção solicitada', order.requested_correction],
    ['Solicitante', order.requester],
    ['Abertura', formatarData(order.opened_at)]
  ];
  const text = fields.map(([label, value]) => `${label}: ${value || ''}`).join('\n');
  const html = `<h2>Nova Ordem de Serviço</h2><dl>${fields.map(([label, value]) =>
    `<dt><strong>${escaparHtml(label)}</strong></dt><dd>${escaparHtml(value)}</dd>`
  ).join('')}</dl>`;

  await transport.sendMail({
    from: remetente,
    to: order.manager_email,
    subject,
    text,
    html
  });
}

export async function processarFilaNotificacoes() {
  const transport = getMailTransport();
  if (!transport) return;

  const { rows: jobs } = await pool.query(
    `WITH proximos AS (
       SELECT id
       FROM notification_jobs
       WHERE job_type = 'OS_OPENED'
         AND status = 'PENDING'
         AND next_attempt_at <= NOW()
       ORDER BY scheduled_at, id
       LIMIT $1
       FOR UPDATE SKIP LOCKED
     )
     UPDATE notification_jobs job
     SET status = 'PROCESSING',
         attempts = job.attempts + 1,
         processing_started_at = NOW()
     FROM proximos
     WHERE job.id = proximos.id
     RETURNING job.id, job.service_order_id, job.attempts`,
    [BATCH_SIZE]
  );

  for (const job of jobs) {
    try {
      const { rows } = await pool.query(
        `SELECT number, checklist_code, checklist_description, item_code, question, area,
                manager_name, manager_email, irregularity, requested_correction, requester, opened_at,
                origin, location, criticality, correction_deadline
         FROM service_orders
         WHERE id = $1`,
        [job.service_order_id]
      );
      if (!rows[0]) throw new Error('OS da notificação não encontrada.');
      await enviarEmail(transport, rows[0]);
      await marcarEnvioConcluido(job.id, job.service_order_id);
      console.log(`[email] Notificação da OS ${rows[0].number} enviada para o gestor.`);
    } catch (error) {
      await marcarFalhaEnvio(job, error);
      console.error(`[email] Falha ao enviar notificação da OS ${job.service_order_id}:`, error?.message || error);
    }
  }
}

export async function recuperarNotificacoesInterrompidas() {
  await pool.query(
    `UPDATE notification_jobs
     SET status = 'PENDING', processing_started_at = NULL, next_attempt_at = NOW()
     WHERE status = 'PROCESSING'
       AND processing_started_at < NOW() - INTERVAL '10 minutes'`
  );
}
