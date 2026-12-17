# API e PostgreSQL

O aplicativo Ionic deve chamar esta API; ele nunca recebe credenciais do PostgreSQL. A API conecta ao banco usando `DATABASE_URL`, valida tokens e aplica as permissões armazenadas em `app_users.screen_permissions`.

## Configuração

### PostgreSQL local neste computador

Para a instalação PostgreSQL 13 padrão no Windows, execute na raiz do repositório:

```powershell
.\server\configure-local-postgres.ps1
```

O script usa a base vazia `checklist`, pede a senha administrativa e a senha inicial do app em prompts ocultos, cria o usuário de serviço `checklist_app` com senha aleatória, aplica o esquema, cria a conta `ADMIN` e carrega os dados de demonstração definidos em `sql/002_test_data.sql`. A senha inicial de bootstrap é removida do `.env` após criar a conta. O ambiente de desenvolvimento já aponta `apiBaseUrl` para `http://localhost:3000/api`.

Depois do setup, inicie/reinicie a API com `npm --prefix server start`. A conta inicial do app usa login `ADMIN` e a senha escolhida no prompt. Dados carregados são demonstração; nenhum e-mail ou WhatsApp de teste é enviado.

Se a conta `ADMIN` já existia antes das últimas permissões de tela, execute `npm --prefix server run migrate` e reinicie a API. A migração atualiza essa conta bootstrap para supervisor e garante as permissões de checklist, OS e dashboard.

### E-mail e alertas de OS

Configure `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASSWORD` e `MAIL_FROM` em `server/.env`. A fila persiste em `notification_jobs`; jobs são processados em lotes a cada 30 segundos, com até cinco tentativas. Enquanto SMTP não estiver configurado, permanecem pendentes. O remetente pode ser definido como `Protheus 12 no-reply <relatorios@grafile.com.br>`; confirme host, porta, criptografia e credenciais com a equipe de TI. O worker envia **somente e-mail**; WhatsApp não é chamado. Nunca versione nem compartilhe as credenciais SMTP.

O worker verifica prazos próximos e vencidos a cada minuto. O período de aviso antecipado pode ser ajustado por `REMINDER_DAYS_BEFORE` (padrão 3). O processo API precisa permanecer ativo; para alta disponibilidade, mova o worker para um serviço separado ou scheduler gerenciado.

### Backup

No Windows com PostgreSQL 13 instalado no caminho padrão, gere um backup com:

```powershell
.\server\backup-postgres.ps1
```

O arquivo custom-format vai para `server/backups/` (ignorado pelo Git). Armazene uma cópia fora da máquina e teste a restauração periodicamente com `pg_restore` em uma base de teste. Em produção, configure retenção e backup automatizado no provedor PostgreSQL.

As permissões de edição e exclusão são independentes para checklists, gestores, usuários e OS (`EDITAR_*` / `EXCLUIR_*`), além das permissões de acesso às telas. Na migração, permissões antigas de cadastro são convertidas para as operações equivalentes já existentes, preservando o acesso anterior. Somente supervisores podem administrar usuários. Após atualizar a API, execute `npm run migrate`; as permissões podem então ser ajustadas por usuário na tela **Gerenciar Usuários**. O Dashboard permanece somente para visualização.

### Setores

Os setores (Segurança do Trabalho, Manutenção, Oficina, Obras...) ficam na tabela `areas` e são administrados por supervisores na tela **Setores** (`GET/POST/PUT/DELETE /api/areas`). Checklists, usuários e gestores só podem ser gravados com um setor cadastrado. Cada setor define o título do PDF e o rótulo de quem preenche. Ao atualizar a API, execute `npm run migrate`: a migração cadastra automaticamente todos os setores já usados no banco (o `SESMT` mantém o título "CHECK LIST DE SEGURANÇA" e o rótulo "RESPONSÁVEL PREENCHIMENTO SESMT"). Para juntar setores duplicados (ex.: `MANUTENCAO` e `MANUTENÇÃO`), edite um deles e renomeie para o nome do outro; o app pede confirmação e move checklists, usuários, gestores, inspeções e OS.

### Vários setores por usuário, criticidade e OS avulsa

- **Setores adicionais**: além do setor principal, o usuário pode atuar em outros setores (campo "Outros setores em que atua" em **Gerenciar Usuários**). Os filtros da API consideram todos eles.
- **Prazo automático por criticidade**: cada item do checklist pode ter criticidade (baixa, média, alta, crítica). Na tela **Setores** define-se o prazo em dias de cada nível (padrão 15/7/3/1). A OS aberta com criticidade já nasce com o prazo calculado no fuso `APP_TIMEZONE` (padrão `America/Sao_Paulo`); o gestor pode alterar.
- **Fotos no servidor**: a foto do item não conforme vira a foto "antes" da OS, e a foto "depois" registra a correção. Ficam na tabela `service_order_photos` (`GET/PUT /api/service-orders/:id/photos/antes|depois`, JPEG/PNG/WEBP até 3 MB) e aparecem em qualquer aparelho. Fotos antigas, salvas só no aparelho, continuam sendo exibidas nele.
- **OS avulsa**: botão **Nova OS** na tela de OS, para corretivas sem checklist (setor, gestor, local/equipamento, problema, correção, criticidade e foto).

Após atualizar, execute `npm run migrate` (as colunas novas são criadas com `ADD COLUMN IF NOT EXISTS`).

### Equipamentos, pré-uso com bloqueio e medições com limites

- **Cadastro de equipamentos** (tela **Equipamentos**): TAG única, descrição, setor, local, modelo, nº de série e o checklist de pré-uso ligado ao equipamento. Tabelas `assets` e `asset_events` (histórico de cadastro, inspeções, bloqueios e liberações).
- **Etiquetas QR**: a tela gera um PDF A4 com 3 etiquetas por linha; o QR contém a TAG. No app, o botão de QR (tela Equipamentos ou Responder) lê a etiqueta pela câmera; quando o aparelho não lê QR, digita-se a TAG.
- **Checklist de pré-uso**: no cadastro do checklist escolha o tipo **Pré-uso de equipamento** e marque os itens críticos ("bloqueia o equipamento se não conforme"). Ao responder, o equipamento é obrigatório. Se algum item crítico for não conforme, **a API bloqueia o equipamento** na mesma transação da inspeção e o app mostra "NÃO UTILIZAR".
- **Liberação**: uma inspeção aprovada não desbloqueia. Só quem tem a permissão **Liberar equipamento bloqueado** libera, informando o motivo (`POST /api/assets/:id/release`). O bloqueio manual usa `POST /api/assets/:id/block`.
- **Medições com limites**: itens do tipo Número aceitam mínimo, máximo e unidade (ex.: 28 a 35 PSI). Valor fora da faixa conta como não conforme, abre OS e pode bloquear o equipamento.
- **Permissões novas**: `EQUIPAMENTOS` (cadastrar e bloquear), `EDITAR_EQUIPAMENTO`, `EXCLUIR_EQUIPAMENTO` e `LIBERAR_EQUIPAMENTO`. O `npm run migrate` concede todas ao ADMIN; os demais usuários recebem em **Gerenciar Usuários** e precisam entrar de novo no app.
- **Android**: a leitura do QR usa a câmera; o APK precisa ser gerado de novo (permissão `CAMERA` no `AndroidManifest.xml`).

### Uso sem internet e assinatura digital

- **Sem internet**: o app guarda no aparelho a última lista de checklists, gestores, setores e equipamentos baixada por cada usuário. Inspeções, OS (de checklist e avulsas) e fotos gravadas sem conexão ficam numa fila no aparelho (IndexedDB) e são enviadas em ordem quando a internet volta, a cada minuto enquanto houver pendências ou pelo botão **Sincronizar agora** (menu **Sincronização**).
- **Reenvio sem duplicar**: `POST /api/inspections` e `POST /api/service-orders` aceitam de novo o mesmo `id` e devolvem o registro já gravado (`already_saved: true`). O número da OS é gerado pelo servidor na sincronização.
- **Pré-uso sem internet**: o app avisa na hora "NÃO UTILIZAR" se um item crítico reprovar; o bloqueio oficial do equipamento é registrado quando a inspeção chega ao servidor. A situação do equipamento mostrada sem internet é a da última sincronização.
- **Recusas**: o que a API recusar (ex.: gestor inativo, setor removido) fica na tela **Sincronização** com o motivo, para tentar de novo ou descartar. Sessão expirada (o token vale 8 horas) não perde nada: basta entrar de novo com o mesmo usuário.
- **Abrir o app sem internet**: na tela de login aparece "Sem internet: continuar como …" para o último usuário que entrou no aparelho. O primeiro login precisa de internet.
- **Assinatura digital**: ao responder, o responsável assina com o dedo no quadro da tela. A imagem (PNG, até 200 KB) é gravada com a inspeção (`inspections.signature_png`, `signed_at`) e sai no PDF, também na reimpressão pelo histórico (`GET /api/inspections/:id/signature`). No cadastro do checklist, **Exigir assinatura do responsável** torna a assinatura obrigatória (a API também confere).
- O histórico marca as inspeções assinadas e as feitas sem internet (`recorded_offline`, com a data em que chegaram ao servidor).

Após atualizar, execute `npm run migrate` (colunas `checklists.require_signature`, `inspections.signature_png`, `signed_at` e `recorded_offline`).

### Manutenção preventiva e indicadores (MTBF/MTTR)

- **Planos preventivos** (tela **Manutenção Preventiva**): equipamento, título, tarefas, intervalo em dias, antecedência, próxima data, gestor e criticidade. Tabela `maintenance_plans`.
- **OS automática**: quando faltam os dias de antecedência para o vencimento, a API abre uma OS de origem `PREVENTIVA` (prazo = vencimento) e envia o e-mail ao gestor. Roda 15 s após o servidor subir, a cada hora e pelo botão **Gerar OS** (`POST /api/maintenance-plans/generate`). Há no máximo uma OS preventiva aberta por plano (índice único). Sem gestor ativo no setor, o plano mostra o aviso e nenhuma OS é aberta.
- **Próximo vencimento**: ao concluir a OS preventiva, `last_done_at` recebe a data de conclusão e `next_due` passa a ser essa data + intervalo.
- **OS ligada ao equipamento**: a OS aberta no pré-uso e a OS avulsa (campo **Equipamento**, opcional) gravam `service_orders.asset_id`. É isso que alimenta os indicadores por equipamento.
- **Indicadores** (tela **Indicadores de Manutenção**, `GET /api/maintenance-indicators?period=AAAA-MM&months=1|3|6|12&area=`):
  - **Falha** = OS corretiva (checklist ou avulsa) aberta para o equipamento no período.
  - **MTTR** = média de horas entre abertura e conclusão das corretivas concluídas no período.
  - **Disponibilidade** = parte do período em que o equipamento não esteve bloqueado (eventos de bloqueio/liberação).
  - **MTBF** = horas disponíveis ÷ falhas.
  - Também: OS abertas/concluídas, % concluídas no prazo, em aberto e atrasadas, backlog por criticidade, cumprimento das preventivas, tendência de 6 meses, ranking por equipamento e resumo por setor.
- **Permissões novas**: `PREVENTIVA` (cadastrar planos e gerar OS), `EDITAR_PREVENTIVA`, `EXCLUIR_PREVENTIVA` e `INDICADORES_MANUTENCAO`. O `npm run migrate` concede todas ao ADMIN.
- Na hospedagem gratuita do Render o servidor "dorme" sem acesso; a geração horária só roda com ele acordado. Ao acordar, a verificação roda em 15 s, então nenhuma OS se perde, só pode atrasar.

Após atualizar, execute `npm run migrate` (tabela `maintenance_plans`, colunas `service_orders.asset_id`/`plan_id` e a origem `PREVENTIVA`).

As rotas mutáveis geram eventos em `audit_events`; login tem limite de cinco tentativas a cada 15 minutos por processo.

### Dados de demonstração

Para apresentar o app ou conferir o Dashboard e os Indicadores com dados, rode na pasta `server` (depois do `npm run migrate`):

```powershell
npm run seed-demo               # cria (ou recria do zero) os dados de demonstração
npm run seed-demo -- --remover  # apaga todos os dados de demonstração
```

- Cria 3 setores (`DEMO MANUTENÇÃO`, `DEMO OFICINA`, `DEMO SEGURANÇA DO TRABALHO`), 3 gestores, 4 checklists (2 de inspeção e 2 de pré-uso), 6 equipamentos (1 bloqueado), 4 planos preventivos (vencido, na antecedência e em dia), cerca de 100 inspeções dos últimos 4 meses e 13 OS de checklist, avulsas e preventivas. As datas são calculadas a partir do dia em que o comando roda.
- Tudo fica identificado: nomes e códigos com `DEMO`, ids começando com `demo-` e OS numeradas `DEMO-OS-…`, fora da numeração real.
- Não cria usuários nem e-mails na fila. Os gestores usam endereços `@example.com`, que não existem.
- Os setores de demonstração só aparecem para o ADMIN ou para usuários que os recebam como setor adicional.
- `--remover` apaga também o que for registrado depois nos setores de demonstração (inspeções, OS, equipamentos) e tira esses setores dos usuários que os tinham como setor adicional. Usuários com um setor de demonstração como setor principal são listados para troca manual.
- Tudo roda numa transação: se algo falhar, nada é gravado.

### Publicação na internet (Render)

O arquivo `render.yaml`, na raiz do repositório, publica esta API no [Render](https://render.com) com HTTPS, para que o APK e o app Windows funcionem fora da rede da empresa. O banco continua no Supabase.

1. No Render, entre com a conta do GitHub e escolha **New › Blueprint**, selecionando este repositório e o branch desejado.
2. Preencha as variáveis pedidas (`sync: false`) com os mesmos valores do `server/.env`: `DATABASE_URL`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD` e `MAIL_FROM`. O `JWT_SECRET` é gerado pelo próprio Render.
3. Aplique o Blueprint. Ao final, `https://checklist-digital-api.onrender.com/api/health` deve responder `{"ok":true,...}`. Se o Render atribuir outro endereço, ajuste `apiBaseUrl` em `src/environments/environment.mobile.ts` e gere o APK e o instalador de novo.

Variáveis específicas da hospedagem:

- `PORT`: informada pelo Render; localmente continua valendo `API_PORT`.
- `TRUST_PROXY=1`: usa o IP real do cliente nos limites de acesso (atrás do proxy HTTPS).
- `CORS_ORIGINS` (opcional): origens aceitas, separadas por vírgula. Sem ela, valem as do APK (`https://localhost`), do app Windows (`app://checklist`) e do desenvolvimento.
- `MAIL_TLS_REJECT_UNAUTHORIZED=false`: aceita o certificado vencido do servidor de e-mail **somente no SMTP**. Prefira esta variável a `NODE_TLS_REJECT_UNAUTHORIZED=0`, que desliga a verificação de certificados de todas as conexões, inclusive a do banco.

O login aceita até 10 tentativas erradas por IP a cada 15 minutos. No plano gratuito, o serviço "adormece" após 15 minutos sem uso: o primeiro acesso seguinte leva cerca de 1 minuto, e os e-mails de OS só são enviados enquanto ele está ativo. O plano pago (Starter) mantém a API sempre ligada.

### Provisionamento manual ou servidor hospedado

1. Crie um banco PostgreSQL e um usuário próprio para a aplicação, com permissões somente nesse banco. Exemplo executado no `psql` por um administrador do PostgreSQL:

	```sql
	CREATE ROLE app_user LOGIN PASSWORD 'defina-uma-senha-forte';
	CREATE DATABASE app_checklist OWNER app_user;
	```

2. Copie `server/.env.example` para `server/.env` e configure `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS` e o bootstrap administrativo. Para Supabase, use a connection string PostgreSQL do painel (preferencialmente o pooler em ambientes serverless), habilite SSL (padrão) e configure `DATABASE_SSL_CA` com o caminho (absoluto ou relativo a `server/`) do certificado CA baixado nas configurações de conexão SSL do projeto. O certificado é validado; não desative a validação para contornar erros TLS. `DATABASE_SSL=false` só deve ser usado em PostgreSQL local sem SSL. Gere um segredo para JWT com `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.
3. Instale as dependências com `npm install` dentro de `server`.
4. Execute `npm run migrate` e depois `npm start`.
5. O desenvolvimento usa `http://localhost:3000/api`. Em produção, `src/environments/environment.prod.ts` usa `/api`, esperando que o host do frontend encaminhe esse caminho para a API. Se frontend e API estiverem em hosts diferentes, configure `apiBaseUrl` com a URL HTTPS pública da API e inclua a origem do frontend em `CORS_ORIGINS`.

O `BOOTSTRAP_ADMIN_PASSWORD` é lido somente pelo processo servidor e convertido em hash scrypt. Remova a variável de ambiente depois da criação da conta. Não versione `.env` nem compartilhe a senha do banco.

Após a primeira migração, use o usuário criado em `BOOTSTRAP_ADMIN_LOGIN` para cadastrar outras contas pela tela **Gerenciar Usuários**. Senhas devem ter ao menos 12 caracteres e nunca são devolvidas pela API.

## Rotas principais

- `POST /api/auth/login`
- `GET /api/auth/me`
- `/api/users`
- `/api/checklists`
- `/api/inspections`
- `/api/managers`
- `/api/service-orders`
- `/api/dashboard?period=AAAA-MM`

Rotas de dados exigem token Bearer e permissão específica. Cada usuário (supervisores inclusive) recebe apenas dados do setor principal e dos setores adicionais; só o login `ADMIN` consulta todas as áreas. Em `/api/users`, o supervisor só vê e altera usuários cujos setores estejam todos entre os seus, e só atribui esses setores; a conta `ADMIN` só é alterada pelo próprio ADMIN. Fotos ficam na tabela `service_order_photos`.

O projeto não tinha PostgreSQL nem Docker disponíveis no ambiente de desenvolvimento. A API e as migrações podem ser verificadas aqui, mas a conexão real depende de um servidor PostgreSQL acessível e da configuração do arquivo `.env`.