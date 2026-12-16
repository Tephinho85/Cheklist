CREATE TABLE IF NOT EXISTS app_users (
  id TEXT PRIMARY KEY,
  login TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  signature_profile TEXT NOT NULL CHECK (signature_profile IN ('TITULAR', 'AUXILIAR')),
  access_level TEXT NOT NULL CHECK (access_level IN ('OPERADOR', 'SUPERVISOR')),
  can_sign BOOLEAN NOT NULL DEFAULT FALSE,
  screen_permissions TEXT[] NOT NULL DEFAULT '{}',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Setores/áreas da empresa (Segurança do Trabalho, Manutenção, Oficina, Obras...).
-- O nome é a chave usada como texto em checklists, usuários, gestores, inspeções e OS.
-- report_title e inspector_label personalizam o PDF de cada setor.
CREATE TABLE IF NOT EXISTS areas (
  name TEXT PRIMARY KEY CHECK (name = UPPER(BTRIM(name)) AND name <> ''),
  report_title TEXT NOT NULL DEFAULT 'CHECKLIST DE INSPEÇÃO',
  inspector_label TEXT NOT NULL DEFAULT 'RESPONSÁVEL PELA INSPEÇÃO',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS checklists (
  code TEXT PRIMARY KEY,
  revision TEXT NOT NULL,
  description TEXT NOT NULL,
  area TEXT NOT NULL,
  monthly_inspection_goal INTEGER NOT NULL DEFAULT 0 CHECK (monthly_inspection_goal >= 0),
  items JSONB NOT NULL DEFAULT '[]'::JSONB CHECK (jsonb_typeof(items) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS area_managers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  email TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inspections (
  id TEXT PRIMARY KEY,
  checklist_code TEXT NOT NULL,
  checklist_description TEXT NOT NULL,
  checklist_revision TEXT,
  area TEXT NOT NULL,
  executed_at TIMESTAMPTZ NOT NULL,
  responsible_user_id TEXT REFERENCES app_users(id) ON DELETE SET NULL,
  responsible_name TEXT NOT NULL,
  responses JSONB NOT NULL DEFAULT '[]'::JSONB CHECK (jsonb_typeof(responses) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS inspections_executed_at_idx ON inspections (executed_at);
CREATE INDEX IF NOT EXISTS inspections_checklist_code_idx ON inspections (checklist_code);
CREATE INDEX IF NOT EXISTS inspections_responsible_idx ON inspections (responsible_user_id);

CREATE TABLE IF NOT EXISTS service_orders (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  inspection_id TEXT,
  checklist_code TEXT NOT NULL,
  checklist_description TEXT NOT NULL,
  checklist_revision TEXT NOT NULL DEFAULT '',
  item_code TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  irregularity TEXT NOT NULL,
  requested_correction TEXT NOT NULL,
  area TEXT NOT NULL,
  manager_id TEXT REFERENCES area_managers(id) ON DELETE SET NULL,
  manager_name TEXT NOT NULL,
  manager_email TEXT NOT NULL,
  manager_whatsapp TEXT NOT NULL,
  requester TEXT NOT NULL,
  opened_at TIMESTAMPTZ NOT NULL,
  correction_deadline DATE,
  deadline_reported_by TEXT,
  completed_at TIMESTAMPTZ,
  status TEXT NOT NULL CHECK (status IN ('PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA')),
  notification_status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (notification_status IN ('PENDENTE', 'ENVIADA', 'FALHOU')),
  history JSONB NOT NULL DEFAULT '[]'::JSONB CHECK (jsonb_typeof(history) = 'array'),
  observations TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS service_orders_area_idx ON service_orders (area);
CREATE INDEX IF NOT EXISTS service_orders_deadline_idx ON service_orders (correction_deadline) WHERE status <> 'CONCLUIDA';
CREATE INDEX IF NOT EXISTS service_orders_checklist_idx ON service_orders (checklist_code);

CREATE TABLE IF NOT EXISTS service_order_counters (
  year INTEGER PRIMARY KEY,
  last_number INTEGER NOT NULL CHECK (last_number > 0)
);

CREATE TABLE IF NOT EXISTS service_order_photos (
  id TEXT PRIMARY KEY,
  service_order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
  photo_kind TEXT NOT NULL CHECK (photo_kind IN ('antes', 'depois')),
  mime_type TEXT NOT NULL,
  image_data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (service_order_id, photo_kind)
);

CREATE TABLE IF NOT EXISTS notification_jobs (
  id BIGSERIAL PRIMARY KEY,
  service_order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL CHECK (job_type IN ('OS_OPENED', 'DEADLINE_SOON', 'OVERDUE')),
  dedupe_key TEXT NOT NULL UNIQUE,
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processing_started_at TIMESTAMPTZ,
  last_error TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS notification_jobs_pending_idx
  ON notification_jobs (next_attempt_at, scheduled_at) WHERE status = 'PENDING';
ALTER TABLE notification_jobs ADD COLUMN IF NOT EXISTS processing_started_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT REFERENCES app_users(id) ON DELETE SET NULL,
  method TEXT NOT NULL,
  route TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS audit_events_user_created_idx ON audit_events (user_id, created_at DESC);
-- Fase 2: usuário em vários setores, prazo automático por criticidade e OS avulsa.
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS additional_areas TEXT[] NOT NULL DEFAULT '{}';

-- Prazo de correção (em dias corridos) de cada nível de criticidade, por setor.
ALTER TABLE areas ADD COLUMN IF NOT EXISTS deadline_days_low INTEGER NOT NULL DEFAULT 15
  CHECK (deadline_days_low BETWEEN 0 AND 365);
ALTER TABLE areas ADD COLUMN IF NOT EXISTS deadline_days_medium INTEGER NOT NULL DEFAULT 7
  CHECK (deadline_days_medium BETWEEN 0 AND 365);
ALTER TABLE areas ADD COLUMN IF NOT EXISTS deadline_days_high INTEGER NOT NULL DEFAULT 3
  CHECK (deadline_days_high BETWEEN 0 AND 365);
ALTER TABLE areas ADD COLUMN IF NOT EXISTS deadline_days_critical INTEGER NOT NULL DEFAULT 1
  CHECK (deadline_days_critical BETWEEN 0 AND 365);

-- CHECKLIST = aberta a partir de um item não conforme; AVULSA = corretiva aberta direto na tela de OS.
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'CHECKLIST'
  CHECK (origin IN ('CHECKLIST', 'AVULSA'));
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS criticality TEXT
  CHECK (criticality IN ('BAIXA', 'MEDIA', 'ALTA', 'CRITICA'));
-- Local ou equipamento da OS avulsa (ex.: "EMPILHADEIRA 03", "CÂMARA FRIA 2").
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';

-- Fase 3: equipamentos com QR, checklist pré-uso com bloqueio e limites numéricos.
-- INSPECAO = ronda/inspeção comum; PRE_USO = checklist feito antes de usar um equipamento.
ALTER TABLE checklists ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'INSPECAO'
  CHECK (kind IN ('INSPECAO', 'PRE_USO'));

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  -- TAG é o conteúdo do QR da etiqueta (ex.: EMP-03).
  tag TEXT NOT NULL UNIQUE CHECK (tag = UPPER(BTRIM(tag)) AND tag <> ''),
  description TEXT NOT NULL,
  area TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  serial_number TEXT NOT NULL DEFAULT '',
  checklist_code TEXT REFERENCES checklists(code) ON UPDATE CASCADE ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'LIBERADO' CHECK (status IN ('LIBERADO', 'BLOQUEADO')),
  blocked_reason TEXT,
  blocked_at TIMESTAMPTZ,
  blocked_by TEXT,
  blocked_inspection_id TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS assets_area_idx ON assets (area);

-- Histórico de cada equipamento (cadastro, inspeções, bloqueios e liberações).
CREATE TABLE IF NOT EXISTS asset_events (
  id BIGSERIAL PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('CADASTRO', 'INSPECAO', 'BLOQUEIO', 'LIBERACAO')),
  description TEXT NOT NULL,
  user_name TEXT NOT NULL,
  inspection_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS asset_events_asset_idx ON asset_events (asset_id, created_at DESC);

ALTER TABLE inspections ADD COLUMN IF NOT EXISTS asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS inspections_asset_idx ON inspections (asset_id);

-- Fase 4: assinatura digital e inspeções feitas sem internet.
ALTER TABLE checklists ADD COLUMN IF NOT EXISTS require_signature BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE inspections ADD COLUMN IF NOT EXISTS signature_png TEXT;
ALTER TABLE inspections ADD COLUMN IF NOT EXISTS signed_at TIMESTAMPTZ;
ALTER TABLE inspections ADD COLUMN IF NOT EXISTS recorded_offline BOOLEAN NOT NULL DEFAULT FALSE;

-- Fase 5: manutenção preventiva e indicadores (MTBF/MTTR).
CREATE TABLE IF NOT EXISTS maintenance_plans (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (BTRIM(title) <> ''),
  tasks TEXT NOT NULL DEFAULT '',
  interval_days INTEGER NOT NULL CHECK (interval_days BETWEEN 1 AND 3650),
  lead_days INTEGER NOT NULL DEFAULT 7 CHECK (lead_days BETWEEN 0 AND 365),
  next_due DATE NOT NULL,
  last_done_at DATE,
  manager_id TEXT REFERENCES area_managers(id) ON DELETE SET NULL,
  criticality TEXT CHECK (criticality IN ('BAIXA', 'MEDIA', 'ALTA', 'CRITICA')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  generation_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS maintenance_plans_asset_idx ON maintenance_plans (asset_id);
CREATE INDEX IF NOT EXISTS maintenance_plans_due_idx ON maintenance_plans (next_due) WHERE active;

ALTER TABLE service_orders DROP CONSTRAINT IF EXISTS service_orders_origin_check;
ALTER TABLE service_orders ADD CONSTRAINT service_orders_origin_check
  CHECK (origin IN ('CHECKLIST', 'AVULSA', 'PREVENTIVA'));
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS plan_id TEXT REFERENCES maintenance_plans(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS service_orders_asset_idx ON service_orders (asset_id);
CREATE INDEX IF NOT EXISTS service_orders_opened_idx ON service_orders (opened_at);
-- No máximo uma OS preventiva em aberto por plano (o gerador pode rodar em paralelo).
CREATE UNIQUE INDEX IF NOT EXISTS service_orders_plano_aberto_idx
  ON service_orders (plan_id) WHERE plan_id IS NOT NULL AND status <> 'CONCLUIDA';
