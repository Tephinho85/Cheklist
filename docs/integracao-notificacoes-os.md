# Integração de notificações de OS

Quando uma resposta não conforme é selecionada, o aplicativo abre o formulário de OS para indicar o gestor responsável e confirmar a irregularidade e a correção. Ao confirmar, a API grava a OS e agenda um e-mail para o endereço do gestor. O aplicativo não envia e-mail diretamente.

## Configuração do SMTP

Configure estas variáveis no `server/.env`, no computador que executa a API:

```env
MAIL_HOST=mail.grafile.com.br
MAIL_PORT=25
MAIL_SECURE=false
MAIL_USER=relatorios@grafile.com.br
MAIL_PASSWORD=senha-ou-senha-de-aplicativo-fornecida-pela-TI
MAIL_FROM="Protheus 12 no-reply <relatorios@grafile.com.br>"
```

Para a configuração informada pela TI (`mail.grafile.com.br`, porta `25`), use STARTTLS. O app exige a negociação TLS nessa conexão e mantém a validação do certificado; se o servidor não oferecer STARTTLS ou apresentar certificado inválido/vencido, o envio falhará até a equipe de TI corrigir o servidor.

```env
MAIL_HOST=mail.grafile.com.br
MAIL_PORT=25
MAIL_SECURE=false
MAIL_USER=relatorios@grafile.com.br
MAIL_PASSWORD=senha-ou-senha-de-aplicativo-fornecida-pela-TI
MAIL_FROM="Protheus 12 no-reply <relatorios@grafile.com.br>"
```

A senha SMTP deve ser fornecida pela equipe de TI ou pelo administrador do e-mail. Não coloque senhas no código, no frontend ou neste documento, e não as envie por conversa. Depois de salvar as variáveis no `.env`, reinicie a API para carregar a configuração.

Sem `MAIL_HOST`, `MAIL_USER` ou `MAIL_PASSWORD`, a OS continua sendo criada, mas a notificação fica pendente. O servidor tenta enviar os e-mails pendentes a cada 30 segundos, registra o sucesso na OS e repete falhas até cinco tentativas. O botão de reenvio agenda outra tentativa. A notificação implementada é por e-mail; WhatsApp não está integrado.

O e-mail é enviado ao e-mail cadastrado no gestor responsável e inclui número da OS, checklist, item, área, irregularidade, correção, solicitante e data de abertura.

## Prazos e evidências

O prazo é informado no acompanhamento da OS e fica associado ao usuário logado que o registrou. O app classifica prazos próximos considerando os três dias anteriores ao vencimento e verifica lembretes ao abrir a tela de OS e a cada hora enquanto o app está aberto. Alertas locais não são executados com o app fechado; notificações em segundo plano exigem um serviço agendador no backend.

Fotos antes/depois são comprimidas e armazenadas no IndexedDB do dispositivo. Elas não são compartilhadas entre dispositivos nem enviadas ao backend por esta integração.