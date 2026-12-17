# Manual de Utilização — Checklist Digital

Inspeções, Ordens de Serviço, equipamentos e manutenção.  
Painel Industrial · versão do aplicativo **v01.05.11-2026** · edição de dezembro de 2026

> Este arquivo é gerado automaticamente por `docs/gerar_manual.py`, junto com o PDF. Para alterar o conteúdo, edite o script e rode `python docs/gerar_manual.py`.

**Para quem é este manual:** para todas as pessoas que usam o aplicativo no dia a dia: quem faz as inspeções, quem acompanha e corrige as Ordens de Serviço e quem administra os cadastros. Não é preciso nenhum conhecimento técnico para seguir as instruções.

**Como ler:** os nomes de botões e telas aparecem em negrito, exatamente como no aplicativo. Os quadros destacados trazem dicas; os marcados com ⚠️ trazem cuidados importantes. Se tiver pressa, comece pelo capítulo 2 (Visão geral) e vá direto à tarefa que precisa.

## Sumário

- [1. O que é o Checklist Digital](#1-o-que-é-o-checklist-digital)
- [2. Visão geral: como tudo se encaixa](#2-visão-geral-como-tudo-se-encaixa)
- [3. Antes de começar](#3-antes-de-começar)
- [4. Entrar no sistema](#4-entrar-no-sistema)
- [5. Navegar pelo aplicativo](#5-navegar-pelo-aplicativo)
- [6. Gerenciar usuários](#6-gerenciar-usuários)
- [7. Setores](#7-setores)
- [8. Gestores por área](#8-gestores-por-área)
- [9. Cadastrar e manter checklists](#9-cadastrar-e-manter-checklists)
- [10. Responder uma inspeção](#10-responder-uma-inspeção)
- [11. Equipamentos e etiquetas com QR](#11-equipamentos-e-etiquetas-com-qr)
- [12. Acompanhar Ordens de Serviço](#12-acompanhar-ordens-de-serviço)
- [13. Manutenção preventiva](#13-manutenção-preventiva)
- [14. Como funcionam os avisos por e-mail](#14-como-funcionam-os-avisos-por-e-mail)
- [15. Usar sem internet e sincronização](#15-usar-sem-internet-e-sincronização)
- [16. Dashboard de checklists](#16-dashboard-de-checklists)
- [17. Indicadores de manutenção](#17-indicadores-de-manutenção)
- [18. Problemas comuns](#18-problemas-comuns)
- [19. Boas práticas](#19-boas-práticas)
- [20. Glossário](#20-glossário)

## 1. O que é o Checklist Digital

O Checklist Digital substitui as fichas de inspeção em papel e organiza a manutenção dos equipamentos. Com ele você:

- cria as fichas de inspeção (os *checklists*) de cada setor, com as perguntas que precisam ser verificadas;
- responde as inspeções pelo computador, tablet ou celular, inclusive **sem internet**;
- faz o **pré-uso** de equipamentos lendo o **QR da etiqueta**, e o sistema bloqueia o equipamento quando um item crítico falha;
- abre uma **Ordem de Serviço (OS)** sempre que encontra algo fora do padrão, ou uma OS avulsa para uma quebra;
- avisa por e-mail o gestor responsável e acompanha prazo, andamento e fotos da correção;
- programa a **manutenção preventiva** dos equipamentos: as OS são abertas sozinhas na data certa;
- consulta no **Dashboard** o cumprimento das metas de inspeção e nos **Indicadores de Manutenção** o MTBF, o MTTR e a disponibilidade.

Todas as informações ficam guardadas no servidor da empresa. Quando o aparelho está sem internet, as inspeções e as OS novas ficam guardadas nele e são enviadas sozinhas quando a conexão volta (capítulo 15).

## 2. Visão geral: como tudo se encaixa

O uso do aplicativo segue uma ordem natural. Os primeiros passos são feitos uma única vez (ou quando algo muda); os últimos fazem parte da rotina.

| Etapa | O que fazer | Tela | Quem costuma fazer |
| --- | --- | --- | --- |
| 1 | Cadastrar os setores que usam o aplicativo e o prazo das OS de cada um. | Setores | Supervisor |
| 2 | Cadastrar as pessoas que vão usar o sistema, seus setores e o que cada uma pode fazer. | Gerenciar Usuários | Supervisor |
| 3 | Cadastrar os gestores de cada setor, que vão receber as OS. | Gestores por Área | Supervisor ou responsável do setor |
| 4 | Criar as fichas de inspeção, com perguntas e meta mensal. | Cadastrar Checklist | Responsável do setor |
| 5 | Cadastrar os equipamentos e imprimir as etiquetas com QR (se o setor usar pré-uso ou preventiva). | Equipamentos | Responsável do setor |
| 6 | Programar as manutenções preventivas dos equipamentos. | Manutenção Preventiva | Manutenção |
| 7 | Fazer as inspeções e abrir OS para os itens não conformes. | Responder Checklist | Inspetor / operador |
| 8 | Informar prazo, atualizar andamento e registrar fotos das correções. | Solicitações de OS | Gestor / responsável |
| 9 | Acompanhar as metas de inspeção e os indicadores de manutenção. | Dashboard de Checklists e Indicadores de Manutenção | Liderança |

> **Dica**
>
> Antes de fazer a primeira inspeção de um setor novo, confirme que existe pelo menos um **gestor ativo** cadastrado para esse setor. Sem ele não é possível abrir OS, e uma inspeção com item não conforme não pode ser finalizada.

## 3. Antes de começar

### 3.1 O que você precisa

- O aplicativo instalado no celular ou no computador (veja 3.3 e 3.4), ou o link do aplicativo fornecido pela empresa, para usar pelo navegador.
- Um **usuário** e uma **senha** criados por um supervisor do sistema.
- Conexão com a internet: Wi-Fi (da empresa, de casa ou outro) ou dados móveis (4G/5G). O aplicativo funciona dentro e fora da empresa.
- Para usar sem internet, entre no aplicativo **com internet** pelo menos uma vez no aparelho. Assim ele guarda as fichas e os cadastros necessários (capítulo 15).

### 3.2 Formas de usar o aplicativo

O Checklist Digital tem as mesmas telas e os mesmos dados em qualquer forma de uso. Tudo o que é gravado em uma delas aparece nas outras, porque as informações ficam no servidor da empresa.

| Forma de uso | Arquivo de instalação | Requisitos |
| --- | --- | --- |
| **Celular ou tablet Android** | Checklist-Digital-v01.05.11-2026.apk | Android 7.0 ou mais recente. Câmera para ler o QR dos equipamentos e tirar fotos. |
| **Computador Windows** | Checklist-Digital-Setup-1.5.11.exe | Windows 10 ou 11 (64 bits) com internet. |
| **Navegador** | Não precisa instalar. | Link fornecido pela empresa (Chrome ou Edge recomendados). |

Os arquivos de instalação são distribuídos pela TI ou pelo responsável pelo sistema (por e-mail, pasta compartilhada, Drive ou mensagem). Instale apenas arquivos recebidos por esses canais oficiais.

> **Não há versão para iPhone**
>
> Por enquanto o aplicativo não está disponível para iPhone ou iPad. Nesses aparelhos, use o link no navegador.

### 3.3 Instalar no celular Android

Como o aplicativo é da empresa e não está na Play Store, a instalação é feita pelo arquivo **.apk**. Na primeira vez, o Android pede uma autorização extra. Isso é normal.

1. Abra no celular a mensagem, o e-mail ou a pasta onde está o arquivo **Checklist-Digital-v01.05.11-2026.apk** e toque nele para baixar.
2. Quando o download terminar, toque em **Abrir** (ou abra o arquivo pelo app **Arquivos**, na pasta **Downloads**).
3. Se aparecer o aviso *“Por segurança, seu telefone não tem permissão para instalar apps desconhecidos desta fonte”*, toque em **Configurações**, ligue a opção **Permitir desta fonte** e volte com a seta do celular.
4. Toque em **Instalar**.
5. Se o **Google Play Protect** mostrar um aviso de app desconhecido, toque em **Mais detalhes** e depois em **Instalar assim mesmo**. O aviso aparece porque o app não veio da Play Store.
6. Ao final, toque em **Abrir**. O ícone **Checklist Digital** (emblema vermelho com a letra F) passa a aparecer na lista de aplicativos.
7. Faça o login normalmente (capítulo 4).

> **Dica**
>
> Depois de instalar, você pode desligar de novo a opção **Permitir desta fonte** em Configurações. O aplicativo continua funcionando.

> **Permissão da câmera**
>
> Na primeira vez que você ler um QR ou tirar uma foto, o Android pergunta se o aplicativo pode usar a câmera. Toque em **Permitir**. Se tiver recusado, libere em **Configurações › Apps › Checklist Digital › Permissões**.

### 3.4 Instalar no computador Windows

1. Copie o arquivo **Checklist-Digital-Setup-1.5.11.exe** para o computador (por exemplo, para a pasta **Downloads**) e dê dois cliques nele.
2. Se aparecer a tela azul *“O Windows protegeu o computador”*, clique em **Mais informações** e depois em **Executar assim mesmo**. O aviso aparece porque o instalador é interno da empresa.
3. Se o instalador perguntar para quem instalar, escolha **Somente para mim**. Assim não é preciso senha de administrador.
4. Confirme a pasta de instalação (a sugerida pode ser mantida) e clique em **Instalar**.
5. Clique em **Concluir**. O aplicativo abre em seguida, se a opção de executar estiver marcada.

O instalador cria o atalho **Checklist Digital** na **Área de Trabalho** e no **Menu Iniciar**. O aplicativo abre em uma janela própria, com o nome **App Checklist** na barra de título e as mesmas telas do navegador. Para imprimir fichas e OS, use os botões de impressão das telas, como no navegador.

### 3.5 Atualizar ou desinstalar

| O que fazer | No celular Android | No computador Windows |
| --- | --- | --- |
| **Atualizar** para uma nova versão | Instale o novo arquivo .apk por cima do atual, seguindo os passos de 3.3. Não é preciso desinstalar antes. | Execute o novo instalador (.exe) e siga os passos de 3.4. A versão anterior é substituída. |
| **Desinstalar** | Toque e segure o ícone do Checklist Digital e escolha **Desinstalar** (ou vá em Configurações › Apps). | Abra **Configurações › Aplicativos**, procure **Checklist Digital** e clique em **Desinstalar**. |
| **Ver a versão instalada** | No menu lateral do aplicativo, abaixo de “Painel Industrial”. | No menu lateral do aplicativo, abaixo de “Painel Industrial”. |

> **⚠️ O que se perde ao desinstalar**
>
> Inspeções, OS, fotos, checklists e cadastros ficam no servidor e **não se perdem**. Você só precisará fazer login de novo.
>
> **Atenção:** inspeções e OS feitas sem internet que ainda não foram enviadas ficam só no aparelho e **são perdidas**. Antes de desinstalar ou limpar os dados do aplicativo, abra **Sincronização** e confirme que não há pendências.

### 3.6 Tipos de usuário: Operador e Supervisor

Cada pessoa tem um **nível de acesso**, um **setor principal** e, se precisar, **outros setores em que atua** (por exemplo: Segurança do Trabalho, Manutenção, Oficina). Isso define o que ela enxerga no aplicativo:

| Nível | O que enxerga | Observações |
| --- | --- | --- |
| **Operador** | Os checklists, inspeções, gestores, equipamentos e OS dos **seus setores** (o principal e os adicionais). | Só pode cadastrar ou alterar informações dos seus setores. |
| **Supervisor** | Também só os dados dos **seus setores** (o principal e os adicionais). | É o único nível que pode gerenciar usuários e setores. O sistema sempre mantém pelo menos um supervisor ativo. |

Somente o usuário **ADMIN** enxerga as informações de **todos os setores**.

Além do nível, cada usuário recebe permissões individuais: quais telas pode usar e se pode **editar** ou **excluir** cada tipo de cadastro. Se você tentar fazer algo sem permissão, verá a mensagem *“Usuário sem permissão para esta operação.”* Nesse caso, fale com um supervisor.

> **Letras maiúsculas**
>
> O aplicativo converte automaticamente para MAIÚSCULAS o que você digita na maioria dos campos (login, nomes, descrições, respostas e observações). Isso é normal e padroniza as informações. E-mails, telefones e senhas não são alterados.

## 4. Entrar no sistema

1. Abra o aplicativo pelo ícone **Checklist Digital** (no celular ou no computador) ou pelo link no navegador.
2. No campo **Usuário ou E-mail**, digite seu usuário (não importa se em maiúsculas ou minúsculas).
3. No campo **Senha**, digite sua senha. Para conferir o que digitou, toque no ícone do **olho** ao lado do campo.
4. Toque em **ENTRAR NO SISTEMA**. O botão só fica disponível quando os dois campos estão preenchidos. Enquanto o aplicativo confere seus dados, o botão mostra **ENTRANDO...** e fica bloqueado.
5. Aparece a mensagem *“Login realizado com sucesso!”* e o aplicativo abre a tela **Cadastrar Checklist**.

> **Primeiro acesso do dia pode demorar**
>
> Quando o sistema fica um tempo sem uso, o servidor “adormece” e leva até 1 minuto para voltar. Se o login demorar mais de 5 segundos, aparece o aviso *“Conectando ao servidor... O primeiro acesso depois de um tempo sem uso pode levar até 1 minuto. Não feche o aplicativo.”* Aguarde: o aplicativo tenta de novo sozinho e entra assim que o servidor responder. Não é preciso tocar no botão outra vez. Durante o expediente (segunda a sábado, das 6h às 19h) o servidor é mantido acordado e essa espera é rara.

#### Se não conseguir entrar

| Mensagem | O que significa e o que fazer |
| --- | --- |
| Usuário ou senha inválidos. | Confira o que digitou. Se a conta foi desativada, ela também não entra: fale com um supervisor. |
| Erro de conexão com o servidor. | O aplicativo não conseguiu falar com o servidor. Verifique sua conexão e tente de novo em alguns instantes. Se precisar trabalhar assim mesmo, veja abaixo. |
| O servidor não respondeu a tempo. Verifique a internet e tente novamente. | O aplicativo esperou cerca de 1 minuto e meio sem resposta. Confira a internet do aparelho e toque em entrar de novo. |

#### Entrar sem internet

Se o aparelho estiver sem internet e alguém já tiver entrado nele antes, aparece o botão **Sem internet: continuar como NOME**. Ele abre a tela **Responder Checklist** com o último usuário que entrou nesse aparelho, para fazer inspeções e abrir OS que serão enviadas depois (capítulo 15). Use apenas se for você: tudo fica registrado com esse nome.

#### Esqueceu a senha?

Toque em **Esqueceu a senha?**. O aplicativo mostrará a orientação *“Para redefinir sua senha, contate o setor de TI.”* Não existe troca automática de senha: um supervisor ou a TI define uma nova senha para você.

> **⚠️ Segurança**
>
> Não compartilhe sua senha. Tudo o que é feito no aplicativo fica registrado com o nome de quem fez (inspeções, assinaturas, abertura e acompanhamento de OS, bloqueio e liberação de equipamentos). Em computadores compartilhados, feche o navegador ao terminar.

## 5. Navegar pelo aplicativo

Toque no botão de **menu** (três linhas, no canto superior esquerdo) para abrir o menu lateral **Painel Industrial**. Logo abaixo da versão aparece a situação da conexão: **🟢 Online** ou **📴 Sem internet**, e quantos registros ainda estão **a enviar**. O menu mostra as telas do sistema:

| Item do menu | Para que serve |
| --- | --- |
| **Responder Checklist** | Fazer uma inspeção ou um pré-uso, abrir OS de itens não conformes e consultar o histórico. |
| **Cadastrar Checklist** | Criar, pesquisar, alterar, imprimir e excluir fichas de inspeção. |
| **Gerenciar Usuários** | Criar e manter as contas de acesso, setores e permissões (somente supervisores). |
| **Setores** | Cadastrar os setores, o título do PDF e o prazo das OS por criticidade. |
| **Gestores por Área** | Cadastrar quem recebe as OS de cada setor. |
| **Equipamentos** | Cadastrar equipamentos, imprimir etiquetas com QR, bloquear e liberar. |
| **Manutenção Preventiva** | Programar as manutenções periódicas de cada equipamento. |
| **Solicitações de OS** | Abrir OS avulsas e acompanhar prazos, andamento, fotos e histórico das OS. |
| **Sincronização** | Ver e enviar o que foi feito sem internet. Um número ao lado indica pendências. |
| **Dashboard de Checklists** | Ver as metas de inspeção do mês e a evolução dos últimos meses. |
| **Indicadores de Manutenção** | Ver OS, MTTR, MTBF, disponibilidade e preventivas atrasadas. |

O menu mostra todas as telas para todos. Se você abrir uma tela para a qual não tem permissão, ela aparecerá vazia ou com uma mensagem de permissão, e os botões de adicionar, editar ou excluir não serão exibidos.

No celular Android, o botão **voltar** fecha a janela ou o menu que estiver aberto e retorna à tela anterior. Nas telas abertas pelo menu, o primeiro toque mostra *“Toque em voltar novamente para sair do aplicativo.”*; tocar de novo em até 2 segundos fecha o aplicativo.

## 6. Gerenciar usuários

> **Quem pode usar esta tela**
>
> Somente usuários com nível **Supervisor** e com a permissão de gerenciar usuários. Para os demais, a lista não é carregada.
>
> O supervisor vê e gerencia só os usuários cujos setores (o principal e todos os adicionais) estejam entre os **seus setores**, e só pode atribuir esses setores. Quem atua em algum setor que não é dele não aparece na lista. Só o **ADMIN** gerencia os usuários de todos os setores, e só ele altera a própria conta ADMIN.

### 6.1 Entender a lista

Cada linha mostra o nome, o login, o setor principal, o perfil de assinatura, o nível de acesso, os outros setores em que a pessoa atua (*Também atua em*), se ela pode assinar e a situação (**Ativo** em verde ou **Inativo** em cinza). Ao lado ficam os botões:

- **Lápis**: editar o usuário;
- **Liga/desliga**: ativar ou inativar a conta (um usuário inativo não consegue entrar);
- **Lixeira** (vermelha): excluir o usuário.

### 6.2 Cadastrar um novo usuário

1. Toque no botão **+** no canto superior direito.
2. Preencha **Login** (o usuário que a pessoa vai digitar para entrar, por exemplo a matrícula) e **Nome**.
3. Em **Setor**, escolha o setor principal da pessoa. A lista mostra os setores ativos da tela Setores (capítulo 7) em que você atua; para o ADMIN, todos.
4. Se a pessoa também trabalha em outros setores, marque-os em **Outros setores em que atua (opcional)**. Ela passa a ver e registrar checklists, gestores e OS desses setores também.
5. Escolha o **Perfil de assinatura**: *Titular* ou *Auxiliar*.
6. Escolha o **Nível de acesso**: *Operador* ou *Supervisor* (administra usuários e setores). Nos dois casos a pessoa vê só os seus setores; para ela ver outro setor, inclua-o em **outros setores em que atua**.
7. Digite a **Senha inicial**, com **no mínimo 12 caracteres**. Entregue-a à pessoa de forma segura.
8. Ajuste as chaves **Pode assinar** e **Ativo**.
9. Em **Acesso às telas**, marque as telas que a pessoa poderá usar (veja 6.3).
10. Em **Permissões para editar e excluir**, marque, para cada cadastro (Checklist, Gestores por área, Usuários, Ordens de Serviço, Equipamentos e Planos preventivos), se ela pode **Editar** e/ou **Excluir**.
11. Toque em **Cadastrar usuário**.

### 6.3 Permissões disponíveis

| Permissão | O que libera |
| --- | --- |
| Responder checklist | Fazer inspeções e pré-usos, abrir OS a partir da inspeção e ver o histórico. |
| Cadastrar checklist | Criar novas fichas de inspeção. |
| Gestores por área | Ver e cadastrar gestores. |
| Ordens de Serviço | Ver a tela de Solicitações de OS e abrir OS avulsas. |
| Gerenciar usuários | Criar usuários (somente supervisores). |
| Equipamentos (cadastrar e bloquear) | Cadastrar equipamentos e bloquear um equipamento manualmente. |
| Liberar equipamento bloqueado | Liberar para uso um equipamento bloqueado. Dê só a quem responde pela segurança do equipamento. |
| Manutenção preventiva (cadastrar planos) | Criar planos de manutenção preventiva e gerar as OS na hora. |
| Indicadores de manutenção (MTBF/MTTR) | Ver a tela Indicadores de Manutenção. É sempre só de consulta. |
| Visualizar Dashboard | Ver o painel de metas. O Dashboard é sempre só de consulta. |
| Editar / Excluir (por cadastro) | Alterar ou apagar checklists, gestores, usuários, OS, equipamentos ou planos preventivos. Por exemplo, sem “Editar” em Ordens de Serviço a pessoa só consegue consultar as OS, sem informar prazo, status ou fotos. |

### 6.4 Alterar, inativar ou excluir

1. Toque no **lápis** do usuário, faça as alterações e toque em **Salvar alterações**.
2. Para trocar a senha, preencha **Nova senha (opcional)**. Se deixar em branco, a senha atual continua valendo.
3. Para bloquear o acesso sem apagar o cadastro, use o botão **liga/desliga**. Prefira inativar a excluir: o histórico fica mais claro.
4. Para excluir, toque na **lixeira** e confirme.

> **⚠️ Regras de proteção**
>
> • Você não pode alterar o seu próprio nível de acesso, nem inativar ou excluir a sua própria conta.
>
> • O sistema não permite remover, rebaixar ou inativar o **último supervisor ativo**, para que nunca fique sem administrador.

## 7. Setores

Os **setores** são as áreas da empresa que usam o aplicativo (por exemplo: Segurança do Trabalho, Manutenção, Oficina, Obras). Checklists, usuários, gestores, equipamentos e OS são sempre ligados a um setor. Todos podem consultar a lista; **somente supervisores** cadastram e alteram setores.

### 7.1 Cadastrar um setor

1. Abra **Setores** no menu e toque no botão **+** no canto superior direito.
2. Preencha o **Nome do setor** (ex.: MANUTENÇÃO).
3. Se quiser, preencha o **Título do relatório (PDF)** e o **Rótulo de quem preenche (PDF)**. Eles aparecem no PDF dos checklists do setor. Em branco, o aplicativo usa o texto padrão mostrado no campo.
4. Em **Prazo da OS por criticidade (dias corridos)**, informe quantos dias o gestor tem para corrigir cada nível: **Baixa**, **Média**, **Alta** e **Crítica**. Os valores sugeridos são 15, 7, 3 e 1 dia.
5. Deixe **Setor ativo** ligado e toque em **Salvar setor**.

### 7.2 Como o prazo por criticidade funciona

Quando um item não conforme tem **criticidade** (definida no checklist ou escolhida ao abrir a OS), a OS já nasce com o prazo do setor. Exemplo: com **Alta = 3 dias**, uma OS aberta no dia 10 nasce com prazo para o dia 13. O gestor pode alterar o prazo depois. Sem criticidade, a OS nasce sem prazo e o gestor o informa.

### 7.3 Editar, inativar ou excluir

- Toque no **lápis** para alterar. Ao **renomear** um setor, checklists, usuários, gestores, inspeções e OS do setor passam para o novo nome.
- Desligue **Setor ativo** para que ele não apareça em novos cadastros. Os registros existentes continuam.
- Toque na **lixeira** e confirme para excluir. Prefira inativar um setor que já tem registros.

## 8. Gestores por área

O **gestor por área** é a pessoa que recebe as Ordens de Serviço de um setor. Ele não precisa ter usuário no aplicativo: basta estar cadastrado com nome, setor, e-mail e WhatsApp.

### 8.1 Cadastrar um gestor

1. Abra **Gestores por Área** no menu.
2. Toque no botão **+** no canto superior direito.
3. Preencha **Nome do gestor**, escolha o **Setor** na lista e preencha **E-mail** e **WhatsApp com DDD** (ex.: +55 11 99999-9999).
4. Deixe **Cadastro ativo** ligado para que ele possa ser escolhido nas novas OS.
5. Toque em **Salvar gestor**.

> **Dica**
>
> O setor é escolhido numa lista, a mesma usada nos checklists e equipamentos. Se o setor não aparecer, ele precisa ser cadastrado (ou reativado) na tela **Setores** por um supervisor.

### 8.2 Editar, inativar ou excluir

- Toque no **lápis** para alterar os dados. Para tirar alguém das novas OS sem apagar o cadastro, desligue **Cadastro ativo**.
- Toque na **lixeira** e confirme para excluir. As OS já abertas para esse gestor continuam registradas.
- O e-mail da OS é enviado para o endereço cadastrado aqui: mantenha-o sempre atualizado.

## 9. Cadastrar e manter checklists

O **checklist** é a ficha de inspeção: um cabeçalho (código, descrição, revisão, setor, tipo e meta) e a lista de perguntas.

### 9.1 Criar um novo checklist

1. Abra **Cadastrar Checklist**. O título da tela será *Criar Novo Formulário*.
2. Preencha o **Código** (ex.: 000002). Ele identifica a ficha e **não pode ser alterado depois**.
3. Preencha a **Descrição** (ex.: Checklist Diário) e a **Revisão** (ex.: 02-10-2026), que indica a versão da ficha.
4. Escolha o **Setor responsável** na lista.
5. Escolha o **Tipo de checklist**: *Inspeção / ronda* ou *Pré-uso de equipamento* (veja 9.3).
6. Marque **Exigir assinatura do responsável ao finalizar** se a ficha precisar ser assinada na tela (veja 10.5).
7. Informe a **Meta mensal de inspeções** (quantas vezes por mês a ficha deve ser preenchida). Use **0** se ainda não houver meta.
8. Toque em **Adicionar Linha** para cada pergunta ou título de seção e preencha as linhas (veja 9.2).
9. Toque em **SALVAR NOVO CHECKLIST**. A mensagem *“Checklist salvo no banco de dados com sucesso!”* confirma a gravação.

### 9.2 Montar as perguntas

Cada linha tem um **ID** (o número do item, como 1 ou 1.1), a **Descrição ou Pergunta** e o **tipo de resposta**:

| Tipo de resposta | Como aparece na inspeção | Quando usar |
| --- | --- | --- |
| Apenas Título de Seção | Um título destacado, sem campo para responder. | Para separar grupos de perguntas (ex.: “1 – EXTINTORES”). |
| Combobox (Status Seleção) | Uma lista suspensa para escolher uma opção. | Muitas opções ou pouco espaço na tela. |
| Radiobox (Opções Visíveis) | Todas as opções visíveis, para tocar em uma. | Poucas opções, como Conforme / Não Conforme. |
| Número | Um campo para digitar um valor, com a faixa aceita. | Medições: temperatura, pressão, quantidade. |
| Texto Livre | Um campo para escrever. | Respostas abertas e descrições. |

- Para **Combobox** e **Radiobox**, escreva as opções separadas por vírgula. Exemplo: *Conforme,Não Conforme,Não se Aplica*.
- Logo abaixo aparece **Quais respostas indicam não conformidade e abrem OS?**. Marque as opções que representam um problema (ex.: *Não Conforme*, *Ruim*, *Vazando*). As opções *Não Conforme* e *NC* já vêm marcadas.
- Para **Número**, informe o **Mínimo**, o **Máximo** e a **Unidade** (ex.: PSI, °C), se houver. Um valor fora da faixa conta como não conforme e abre OS.
- Em **Criticidade se não conforme**, escolha Baixa, Média, Alta ou Crítica para que a OS já nasça com o prazo do setor (veja 7.2). Deixe *Não definida* para o gestor informar o prazo.
- Marque **Resposta Obrigatória?** quando o item não puder ficar em branco. Na inspeção ele aparece com um asterisco (\*).
- Toda pergunta ganha automaticamente um campo de **Observação** na inspeção.
- Para apagar uma linha, toque em **Excluir** no canto da linha.

### 9.3 Checklist de pré-uso de equipamento

O pré-uso é a verificação feita antes de usar um equipamento (empilhadeira, plataforma, veículo, máquina). Quando o **Tipo de checklist** é *Pré-uso de equipamento*:

- cada pergunta ganha a opção **Item crítico: bloqueia o equipamento se não conforme**. Marque-a nos itens que impedem o uso com segurança (freio, cinto, vazamento);
- na inspeção, é obrigatório escolher o equipamento ou ler o QR da etiqueta;
- se um item crítico ficar não conforme, o equipamento é **bloqueado** automaticamente ao finalizar (veja 11.4).

Para que o QR da etiqueta abra esta ficha, escolha-a no campo **Checklist aberto ao ler o QR** do cadastro do equipamento (capítulo 11).

### 9.4 Pesquisar e alterar um checklist

1. Na tela **Cadastrar Checklist**, toque em **Pesquisar**.
2. Digite parte do código, da descrição ou do setor. A lista mostra também a revisão e a meta de cada ficha.
3. Toque no **lápis** da ficha desejada. O título muda para *Alterar Formulário Existente*.
4. Faça as alterações. Lembre-se de atualizar a **Revisão** quando mudar as perguntas.
5. Toque em **SALVAR ALTERAÇÕES NO CHECKLIST**.

Para começar outra ficha do zero, toque em **Novo**. Para imprimir a ficha em branco, toque em **Imprimir** e, na janela do navegador, escolha a impressora ou **Salvar como PDF**.

### 9.5 Excluir um checklist

Na janela de pesquisa, toque na **lixeira** e confirme. Só aparece para quem tem a permissão de excluir checklist.

> **⚠️ Atenção**
>
> A exclusão é permanente. Antes de excluir, confirme com o responsável do setor que a ficha não será mais usada. Se a ficha só mudou, prefira alterá-la e atualizar a revisão.

## 10. Responder uma inspeção

### 10.1 Escolher a ficha

1. Abra **Responder Checklist** no menu.
2. Toque no quadro **Selecione o Checklist** (*Tocar para pesquisar...*), digite o código ou o nome e toque na ficha desejada.
3. Ou toque no ícone de **QR** (Ler QR do equipamento) e aponte a câmera para a etiqueta do equipamento: o aplicativo escolhe o equipamento e abre a ficha ligada a ele (veja 11.3).
4. Confira no cabeçalho a descrição, o **Código** e a **Revisão** antes de começar.

Nos checklists de **pré-uso**, aparece o campo **Equipamento \***: escolha o equipamento na lista ou leia o QR. Se o equipamento escolhido estiver bloqueado, aparece a faixa vermelha **⛔ BLOQUEADO — NÃO UTILIZAR**, com o motivo.

### 10.2 Preencher as respostas

- Responda cada pergunta conforme o tipo: escolher na lista, tocar em uma opção, digitar um número ou escrever.
- Itens com **\*** são obrigatórios. Se ficarem em branco, aparece *“Este campo é de preenchimento obrigatório.”*
- Nas medições com limite, a linha **Faixa aceita** mostra os valores permitidos. Um valor fora dela aparece com **— FORA DA FAIXA** e é tratado como não conforme.
- Use o campo **Observação** para justificar ou detalhar o que encontrou.
- A barra **Progresso da Inspeção**, no topo, mostra quanto da ficha já foi respondido.

### 10.3 Quando encontrar um problema (não conforme)

Ao escolher uma resposta marcada como não conforme no cadastro (por exemplo **Não Conforme**), ou digitar uma medição fora da faixa, três coisas acontecem:

1. A **Observação** daquele item passa a ser obrigatória.
2. Abre-se automaticamente a janela **Gerar OS do item não conforme**, mostrando o checklist, o item e o setor.
3. Você precisa gerar a OS desse item antes de finalizar a inspeção.

Na janela da OS:

1. Em **Gestor responsável**, escolha a pessoa. Aparecem apenas os gestores **ativos** do setor do checklist.
2. Em **Irregularidade identificada**, descreva o problema: o que está errado e onde. Se você já tiver escrito uma observação, ela vem preenchida aqui.
3. Em **Correção solicitada**, explique com clareza o que precisa ser feito.
4. Confira a **Criticidade**. Ela vem do cadastro do item, mas pode ser trocada. Abaixo do campo aparece o prazo automático, por exemplo *“Prazo automático: 3 dia(s), até 13/12/2026.”*
5. Se quiser, toque em **Tirar ou escolher foto** para anexar a **Foto da não conformidade**. Ela vira a foto de “antes” da OS.
6. Toque em **Gerar OS automaticamente**. Aparece *“OS registrada. O envio do e-mail está na fila do servidor.”*
7. No item, aparece a nota verde **OS OS-2026-00012 gerada para este item** (o número varia).

Se fechar a janela sem gerar a OS, toque no botão **Completar dados da Ordem de Serviço** que aparece no item para abri-la novamente. Sem internet, a OS fica guardada no aparelho e recebe o número quando for enviada (capítulo 15).

> **⚠️ Não aparece nenhum gestor?**
>
> • Se a ficha não tiver setor, aparece: *“Defina a área responsável no cadastro deste checklist antes de solicitar uma OS.”*
>
> • Se não houver gestor ativo, aparece: *“Cadastre um gestor ativo para a área … antes de solicitar a OS.”*
>
> Peça a quem tem acesso que corrija o cadastro (capítulos 8 e 9) e tente novamente.

### 10.4 Campos finais da ficha

- **OBSERVAÇÕES GERAIS**: escreva informações gerais que não pertencem a um item. Pode ficar em branco.
- **ORDENS DE SERVIÇO ABERTAS NESTA INSPEÇÃO**: é preenchido **automaticamente** com o item e o número de cada OS gerada nesta inspeção. Não é possível digitar nele.

### 10.5 Assinatura do responsável

No fim da ficha fica o quadro **ASSINATURA DO RESPONSÁVEL**. Assine com o dedo (ou com o mouse, no computador) sobre a linha *Assine aqui*. Seu nome aparece embaixo. Para refazer, toque em **Limpar assinatura**.

- Se o checklist tiver **Exigir assinatura** marcado, o quadro tem um **\*** e a inspeção só é gravada assinada.
- Nos demais checklists, a assinatura é **(opcional)**.
- A assinatura sai no PDF da inspeção e, no histórico, a inspeção aparece com **✍️ Assinada**.

### 10.6 Finalizar

Toque em **GRAVAR E FINALIZAR INSPEÇÃO**. Antes de gravar, o aplicativo confere:

| Situação | Mensagem exibida |
| --- | --- |
| Pré-uso sem equipamento | *Checklist de pré-uso: escolha o equipamento ou leia o QR da etiqueta antes de gravar.* |
| Item não conforme sem OS | *Abra e confirme a OS do item … antes de finalizar a inspeção.* (a janela da OS se abre) |
| Item obrigatório em branco | *Por favor, preencha todos os campos obrigatórios marcados com (\*)* |
| Não conforme sem observação | *A observação é obrigatória para o item … marcado como “Não Conforme”* |
| Assinatura exigida e não feita | *Este checklist exige a assinatura do responsável. Assine no quadro antes de gravar.* |

Com tudo certo, aparece *“Inspeção gravada e finalizada com sucesso!”* e a ficha é limpa para a próxima inspeção. A inspeção fica registrada com a data, a hora e o seu nome como responsável.

- No pré-uso aprovado, a mensagem é *“Pré-uso aprovado: TAG liberado para uso.”*
- Se um item crítico falhou, aparece o alerta vermelho **EQUIPAMENTO BLOQUEADO — NÃO UTILIZAR**, com os itens reprovados. Não use o equipamento até a liberação (veja 11.4).
- Sem internet, aparece *“Sem internet: a inspeção ficou guardada no aparelho e será enviada quando a conexão voltar.”* Se for um pré-uso com item crítico reprovado, aparece o alerta **NÃO UTILIZAR O EQUIPAMENTO**: o bloqueio é registrado no sistema assim que a inspeção for enviada.

### 10.7 Botões de ação da tela

Logo abaixo do campo de seleção da ficha há uma fileira de ícones:

| Ícone | Nome | O que faz |
| --- | --- | --- |
| Duas folhas | Clonar | Cria uma cópia da ficha com um novo código (que você informa). A cópia recebe “(CÓPIA)” na descrição. O código não pode estar vazio nem já existir. |
| Lápis | Editar | Abre a ficha na tela Cadastrar Checklist para alterar as perguntas. |
| Lixeira | Excluir | Apaga a **ficha** (não a inspeção) depois de confirmação. É permanente. |
| Impressora | Imprimir | Gera a ficha em PDF para imprimir ou salvar. |
| Relógio | Histórico | Abre o Histórico de Inspeções (veja 10.8). |
| QR | Ler QR do equipamento | Abre a câmera para ler a etiqueta do equipamento (veja 11.3). |

Os ícones **Clonar**, **Editar** e **Excluir** só aparecem para quem tem a permissão de cadastrar, editar ou excluir checklists, respectivamente.

O botão **Limpar Ficha**, no cabeçalho, apaga todas as respostas, observações e a assinatura ainda não gravadas. Se a ficha já tiver algo preenchido, o aplicativo pergunta *“Limpar a ficha?”* antes; toque em **Limpar** para confirmar ou em **Cancelar** para manter o que foi feito. As OS já geradas na ficha não são apagadas: continuam abertas em **Solicitações de OS**.

### 10.8 Histórico de inspeções

1. Toque no ícone de **relógio** (Histórico).
2. Pesquise por código, nome do checklist, responsável ou data.
3. Cada linha mostra data e hora, responsável, quantidade de respostas e, quando houver, o equipamento, a marca **✍️ Assinada** e a marca **📴 Feita sem internet** (com a data em que chegou ao servidor).
4. Toque em **Imprimir** para gerar o PDF daquela inspeção, com as respostas, as observações, as OS abertas e a assinatura.
5. Toque em **Carregar** para abrir aquela inspeção na tela, só para consulta. Se a ficha atual tiver respostas ainda não gravadas, o aplicativo pergunta antes *“Carregar esta inspeção?”*, porque elas serão substituídas.

> **Inspeção carregada é somente leitura**
>
> Depois de **Carregar**, aparece a faixa *“📄 Consultando a inspeção de …”*: os campos ficam bloqueados e, no lugar de **GRAVAR E FINALIZAR INSPEÇÃO**, aparece **NOVA INSPEÇÃO**. Inspeções finalizadas não são alteradas pelo aplicativo. Para registrar uma nova ronda, toque em **NOVA INSPEÇÃO** e responda com a situação atual. A assinatura da inspeção carregada aparece no PDF (botão **Imprimir** do histórico).

## 11. Equipamentos e etiquetas com QR

A tela **Equipamentos** guarda os equipamentos de cada setor. Cada um tem uma **TAG** (ex.: EMP-03), que vai no QR da etiqueta colada nele. Com isso é possível fazer o pré-uso lendo o QR, bloquear equipamentos com defeito, programar preventivas e medir MTBF, MTTR e disponibilidade.

### 11.1 Cadastrar um equipamento

1. Abra **Equipamentos** no menu e toque no botão **+** (Novo equipamento).
2. Preencha a **TAG (vai no QR da etiqueta)**, a **Descrição** e escolha o **Setor**.
3. Se quiser, preencha **Local**, **Modelo / fabricante** e **Nº de série / patrimônio**.
4. Em **Checklist aberto ao ler o QR**, escolha a ficha que deve abrir quando alguém ler a etiqueta. Para bloquear o equipamento quando um item crítico falhar, use um checklist de **pré-uso** (veja 9.3).
5. Deixe **Ativo** ligado e toque em **Salvar equipamento**.

### 11.2 Imprimir as etiquetas

- Para um equipamento, toque no ícone de **QR** da linha dele.
- Para vários, filtre a lista (pela busca ou pela aba) e toque na **impressora** no topo da tela: saem as etiquetas de todos os equipamentos da lista.
- O PDF abre para imprimir ou salvar. Cole a etiqueta em um local visível e protegido do equipamento.

### 11.3 Ler o QR

O QR pode ser lido em **Responder Checklist** (abre a ficha do equipamento) ou em **Equipamentos** (mostra o equipamento). Toque no ícone de **QR** e aponte a câmera para a etiqueta. Se a câmera não funcionar ou a etiqueta estiver danificada, digite a TAG em **Ou digite a TAG do equipamento** e toque em **Confirmar TAG**.

| Mensagem | O que significa |
| --- | --- |
| Nenhum equipamento com a TAG “…” nos seus setores. | A TAG não está cadastrada ou o equipamento é de um setor que você não acessa. |
| … não tem checklist ligado. Escolha o checklist manualmente. | O equipamento foi escolhido, mas falta preencher o campo **Checklist aberto ao ler o QR** no cadastro dele. |

### 11.4 Bloquear e liberar

Um equipamento **bloqueado** aparece em vermelho com **BLOQUEADO — NÃO USAR** e o motivo. A aba **Bloqueados** mostra só esses equipamentos. O bloqueio acontece de duas formas:

- **Automático**: um pré-uso foi finalizado com um item crítico não conforme. A OS desse item continua sendo aberta normalmente para a correção.
- **Manual**: em **Detalhes e histórico**, toque em **Bloquear** e escreva o motivo.

Depois da correção, quem tem a permissão **Liberar equipamento bloqueado** abre **Detalhes e histórico**, toca em **Liberar para uso** e descreve o que foi corrigido (ex.: *PNEU TROCADO, OS-2026-00012*). Quem não tem a permissão vê o aviso de que somente esses usuários podem liberar.

> **⚠️ Segurança**
>
> Um equipamento bloqueado **não deve ser usado**, mesmo que pareça estar bom. Libere somente depois que a correção for feita e conferida. Todo bloqueio e liberação fica no histórico, com data, hora e nome.

### 11.5 Detalhes e histórico

O botão **Detalhes e histórico** mostra os dados do equipamento, a situação atual (**LIBERADO PARA USO** ou **BLOQUEADO — NÃO UTILIZAR**, com quem bloqueou e quando) e a lista de eventos: cadastro, inspeções, bloqueios e liberações. Use os ícones de **lápis** e **lixeira** da linha para alterar ou excluir o cadastro, conforme suas permissões.

## 12. Acompanhar Ordens de Serviço

Cada OS recebe um número único no formato **OS-ANO-SEQUÊNCIA** (ex.: OS-2026-00012). Ela nasce com status **Pendente** e é acompanhada na tela **Solicitações de OS**. Há três origens de OS:

| Origem | Como nasce |
| --- | --- |
| Checklist | Item não conforme em uma inspeção (capítulo 10). |
| Avulsa | Aberta à mão nesta tela, para uma corretiva que não veio de checklist (veja 12.2). |
| Preventiva | Aberta sozinha pelo sistema a partir de um plano de manutenção preventiva (capítulo 13). |

### 12.1 Ler a tela

No topo, quatro contadores resumem as OS: **Dentro do prazo**, **Próximas** (do vencimento), **Vencidas** e **Concluídas**. Abaixo, cada OS mostra o checklist e o item (ou o setor, nas OS avulsas e preventivas), a irregularidade, a correção solicitada, o gestor, o solicitante, a data de abertura e o prazo, além das etiquetas coloridas:

- **Status**: Pendente, Em andamento ou Concluída;
- **Situação do prazo**: veja a tabela 12.4;
- **Criticidade**: Baixa, Média, Alta ou Crítica, quando definida;
- **E-mail**: PENDENTE (na fila), ENVIADA (entregue ao servidor de e-mail) ou FALHOU. Quando o envio falha, o motivo aparece logo abaixo das etiquetas (por exemplo, *“o servidor de e-mail não respondeu”*).

Por isso, uma OS concluída mostra a etiqueta **Concluída** duas vezes: a primeira é o **status** e a segunda, a **situação do prazo**. Não é erro.

### 12.2 Abrir uma OS avulsa

Use para corretivas que não vieram de um checklist, como a quebra de um equipamento na oficina. É preciso ter a permissão de **Ordens de Serviço**.

1. Toque em **Nova OS**, no canto superior direito.
2. Escolha o **Setor** e o **Gestor responsável**. Se não houver gestor ativo, aparece *“Nenhum gestor ativo neste setor. Cadastre em Gestores por Área.”*
3. Se o problema for em um equipamento cadastrado, escolha-o em **Equipamento (opcional)**. Assim a OS conta nos indicadores do equipamento (capítulo 17).
4. Preencha **Local / equipamento**, **Problema encontrado** e **Correção solicitada**.
5. Escolha a **Criticidade** para que a OS já nasça com o prazo do setor.
6. Se quiser, toque em **Foto do problema (opcional)**.
7. Toque em **Abrir OS**. O gestor recebe o e-mail como nas demais OS. Sem internet, a OS fica guardada no aparelho e é enviada depois.

### 12.3 Atualizar uma OS

1. Toque em **Editar / acompanhar** na OS desejada.
2. Em **Prazo informado pelo gestor**, confira ou escolha a data combinada para a correção. O sistema registra quem informou.
3. Ajuste a **Criticidade**, se necessário.
4. Em **Status**, escolha **Pendente**, **Em andamento** ou **Concluída**.
5. Em **Observação de acompanhamento**, registre o que foi feito ou combinado (opcional).
6. Toque em **Salvar atualização**. Ao marcar **Concluída**, a data de conclusão é registrada e a janela se fecha.

Cada alteração de prazo, status, criticidade, observação ou foto vira uma linha no **Histórico de acompanhamento**, com data, hora e nome de quem fez. O acompanhamento das OS precisa de internet.

> **Somente consulta**
>
> Quem não tem a permissão de editar OS vê o botão **Acompanhar**: consegue ler status, prazo, observações, fotos e histórico, mas não altera nada nem adiciona fotos.

### 12.4 Situação do prazo

| Etiqueta | Quando aparece |
| --- | --- |
| Aguardando prazo | Ainda não foi informado um prazo de correção. |
| Dentro do prazo | Faltam mais de 3 dias para o vencimento. |
| Próxima do vencimento | Faltam 3 dias ou menos (incluindo o próprio dia do vencimento). |
| Vencida | A data do prazo já passou e a OS não foi concluída. |
| Concluída | A OS foi marcada como concluída, independentemente do prazo. |

Enquanto a tela de OS estiver aberta, o aplicativo mostra um **alerta de prazo** (ao abrir e depois a cada hora) quando há OS vencidas ou próximas do vencimento. Cada OS é avisada no máximo uma vez por dia neste aparelho. Os alertas não aparecem com o aplicativo fechado.

### 12.5 Fotos de antes e depois

1. Dentro de **Editar / acompanhar**, vá até **Registro fotográfico**.
2. Toque em **Foto antes da correção** ou **Foto após a correção**. No celular, a câmera pode abrir direto.
3. Tire ou escolha a foto. Ela é enviada ao servidor, aparece na tela e o fato é registrado no histórico.

As fotos ficam guardadas no **servidor**: aparecem em qualquer aparelho e não se perdem se o aplicativo for desinstalado. O aplicativo reduz o tamanho da foto antes de enviar. A foto tirada ao abrir a OS (na inspeção ou na OS avulsa) já aparece como foto de “antes”. Fotos antigas, de versões anteriores do aplicativo, continuam aparecendo apenas no aparelho onde foram tiradas.

### 12.6 Imprimir, reenviar e-mail e excluir

- **Imprimir OS**: gera o documento da OS para imprimir ou salvar em PDF.
- **Reenviar e-mail**: coloca o e-mail da OS de novo na fila para o gestor. Use quando a etiqueta mostrar FALHOU, ou quando o gestor disser que não recebeu. Se o e-mail já tinha sido enviado, o aplicativo pede confirmação antes. Depois, acompanhe a etiqueta **E-mail**: com a tela aberta, ela muda sozinha para ENVIADA em alguns segundos, sem precisar sair e voltar.
- **Lixeira** (só com permissão de excluir OS): apaga a OS depois de confirmação. As notificações ligadas a ela também são removidas.

## 13. Manutenção preventiva

A tela **Manutenção Preventiva** guarda os **planos** de manutenção periódica de cada equipamento (ex.: troca de óleo a cada 90 dias). O sistema abre a OS preventiva sozinho, alguns dias antes do vencimento, e manda o e-mail ao gestor.

### 13.1 Cadastrar um plano

1. Toque no botão **+** no canto superior direito.
2. Escolha o **Equipamento**. O equipamento precisa estar cadastrado (capítulo 11).
3. Preencha o **Título** (ex.: TROCA DE ÓLEO E FILTROS) e as **Tarefas / instruções**, que vão na OS.
4. Em **A cada (dias)**, informe o intervalo entre as manutenções.
5. Em **Abrir OS com (dias) de antecedência**, informe quantos dias antes do vencimento a OS deve ser aberta.
6. Em **Próxima execução**, escolha a data da próxima manutenção.
7. Em **Gestor que recebe a OS**, escolha a pessoa ou deixe *Primeiro gestor ativo do setor*.
8. Escolha a **Criticidade**, se quiser, e deixe **Plano ativo** ligado.
9. Toque em **Salvar plano**.

### 13.2 Como as OS preventivas são abertas

- A cada hora, o sistema verifica os planos. Quando faltam os dias de antecedência (ou menos) para a **próxima execução**, ele abre a OS preventiva, com prazo igual à data de vencimento.
- Cada plano tem no máximo **uma OS preventiva aberta** por vez.
- Ao **concluir** a OS, a próxima execução passa a contar **da data da conclusão**. Exemplo: plano a cada 30 dias, OS concluída em 10/12 → próxima execução em 09/01.
- Para abrir na hora as OS dos planos que já estão na antecedência, toque em **Gerar OS** no topo da tela.

### 13.3 Acompanhar os planos

No topo, três contadores mostram os planos ativos: **⛔ Vencidos**, **⚠️ Na antecedência** e **✅ Em dia**. Use a busca (plano, TAG ou setor) e as abas **Ativos**, **Atenção** e **Inativos**. Cada plano mostra o intervalo, a próxima e a última execução, a situação e, se houver, a etiqueta **OS … aberta**.

> **⚠️ Plano com aviso vermelho**
>
> Se aparecer *“⚠️ Sem gestor ativo no setor … para receber a OS.”*, a OS não foi aberta. Cadastre ou reative um gestor do setor (capítulo 8). O sistema tenta de novo na próxima verificação.

## 14. Como funcionam os avisos por e-mail

Quando uma OS é gerada, o próprio servidor envia um e-mail ao gestor escolhido, com o assunto **“Nova Ordem de Serviço OS-… – SETOR”**. A mensagem traz o número da OS, o checklist e o item (ou o equipamento e o plano, nas preventivas), o setor, a irregularidade, a correção solicitada, quem abriu e a data de abertura.

- O envio acontece em segundo plano. Por isso a OS aparece primeiro com **E-mail PENDENTE**.
- Se o envio falhar, o servidor tenta de novo sozinho, com intervalos cada vez maiores, até **5 tentativas**. Depois disso, a etiqueta fica **FALHOU**.
- Você pode pedir uma nova tentativa a qualquer momento pelo botão de **reenvio** (avião de papel).
- **ENVIADA** significa que o servidor de e-mail aceitou a mensagem. Não é uma confirmação de leitura.
- OS feitas sem internet só geram o e-mail quando chegam ao servidor.

> **WhatsApp**
>
> O número de WhatsApp do gestor aparece na OS para facilitar o contato, mas o aplicativo **não envia mensagens por WhatsApp**. Se a OS for urgente, avise o gestor também pelo canal combinado na empresa.

## 15. Usar sem internet e sincronização

Em locais sem sinal, o aplicativo continua funcionando para o trabalho de campo. O que é feito sem internet fica guardado no aparelho e é enviado ao servidor quando a conexão volta.

### 15.1 O que funciona sem internet

| Funciona | Precisa de internet |
| --- | --- |
| Entrar com o último usuário do aparelho (capítulo 4). | Primeiro login no aparelho. |
| Responder inspeções e pré-usos, com assinatura. | Cadastros (usuários, setores, gestores, checklists, equipamentos e planos). |
| Abrir OS de item não conforme e OS avulsa, com foto. | Acompanhar OS (prazo, status, fotos de antes e depois). |
| Consultar as fichas, equipamentos e gestores já carregados no aparelho. | Histórico de inspeções, Dashboard e Indicadores. |

> **Prepare o aparelho**
>
> O aplicativo só tem sem internet o que já carregou com internet. Antes de ir a um local sem sinal, abra **Responder Checklist** com internet para atualizar as fichas, os equipamentos e os gestores.

### 15.2 Como saber se há algo a enviar

- No menu, abaixo da versão: **🟢 Online** ou **📴 Sem internet** e quantos registros estão **a enviar**.
- Em **Responder Checklist**, a faixa *“📴 Sem internet — as inspeções e OS ficam guardadas no aparelho.”* ou *“⏳ … pendência(s) aguardando envio.”*
- No item **Sincronização** do menu, um número mostra as pendências.

### 15.3 Tela Sincronização

A tela mostra se há internet, quantos registros estão **aguardando envio** e a lista de pendências (inspeções, OS e fotos), com a data em que foram gravadas.

- O envio é **automático** quando a internet volta e a cada minuto enquanto houver pendências. Para enviar na hora, toque em **Sincronizar agora**.
- Quando tudo foi enviado, aparece *“Tudo enviado. Nenhuma pendência neste aparelho.”*
- Se o servidor **recusar** um registro, ele aparece com **Recusada** e o motivo. Corrija o problema (por exemplo, um gestor inativado) e toque em **Tentar de novo**, ou em **Descartar** para apagá-lo do aparelho.
- Se aparecer *“Sessão expirada: entre de novo no app para enviar as pendências.”*, entre de novo com o **mesmo usuário**. Nada é perdido.

A inspeção enviada depois guarda a data e a hora em que foi feita, e não a do envio. No histórico ela aparece com **📴 Feita sem internet**. A OS só recebe o número (OS-ANO-SEQUÊNCIA) quando chega ao servidor.

> **⚠️ Não perca o que está no aparelho**
>
> Até serem enviadas, as pendências existem **só neste aparelho**. Não desinstale o aplicativo, não limpe os dados dele e não troque de aparelho antes de a tela Sincronização mostrar que tudo foi enviado.

## 16. Dashboard de checklists

O Dashboard mostra se as inspeções estão sendo feitas na quantidade prevista. Ele é somente de consulta. Operadores e supervisores veem os números dos seus setores (o principal e os adicionais); somente o ADMIN vê todos os setores.

### 16.1 Escolher o mês

Use as **setas** ao lado do nome do mês ou o campo **Período** para escolher outro mês.

### 16.2 Os quatro números principais

| Indicador | O que mostra |
| --- | --- |
| Previstas | Soma das metas mensais de todos os checklists com meta. |
| Realizadas | Inspeções finalizadas no mês (e quantas delas são de checklists com meta). |
| Cumprimento | Realizadas ÷ previstas, em porcentagem. |
| Pendências | Quantas inspeções ainda faltam para atingir as metas do mês. |

### 16.3 Detalhes

- **Resultado por checklist**: previstas, realizadas, cumprimento (verde quando chega a 100%) e pendências de cada ficha.
- **Resultado por responsável**: quantas inspeções cada pessoa fez e a participação no total.
- **Resultado por período**: gráfico dos últimos 6 meses, comparando as realizadas com a meta.
- **Metas não definidas**: fichas com meta 0. Elas contam como realizadas, mas não entram no cumprimento nem nas pendências.

> **Dica**
>
> Para que uma ficha entre no cálculo de cumprimento, informe a **Meta mensal de inspeções** no cadastro do checklist. A meta atual é usada também para os meses anteriores do gráfico.

## 17. Indicadores de manutenção

A tela **Indicadores de Manutenção** é o painel de acompanhamento da manutenção. Ela reúne os números das OS e dos equipamentos para responder a perguntas como: *as OS estão sendo concluídas no prazo?*, *qual equipamento quebra mais e demora mais para consertar?* e *as preventivas estão em dia?*

É somente de consulta e exige a permissão **Indicadores de manutenção (MTBF/MTTR)**. Cada pessoa vê apenas os números dos **seus setores**; só o **ADMIN** vê todos.

### 17.1 Filtros

- Use as **setas** para escolher o mês final.
- Escolha o período: **Mês**, **3 meses**, **6 meses** ou **12 meses**, terminando no mês escolhido.
- Em **Setor**, escolha um setor ou *Todos os meus setores*.

### 17.2 Os números principais

| Indicador | O que mostra |
| --- | --- |
| Abertas | OS abertas no período, separadas em corretivas e preventivas. |
| Concluídas | OS concluídas no período e a porcentagem concluída dentro do prazo. |
| Em aberto hoje | Todas as OS ainda não concluídas, de qualquer data (não depende do período escolhido), e quantas estão atrasadas. |
| Preventivas no prazo | Das preventivas que venceram no período, quantas foram feitas até o vencimento. |
| MTTR | Tempo médio de reparo: da abertura à conclusão das OS corretivas concluídas no período. Quanto menor, melhor. |
| MTBF | Tempo médio entre falhas: horas disponíveis ÷ número de falhas. Quanto maior, melhor. |
| Disponibilidade | Porcentagem do tempo em que os equipamentos não estiveram bloqueados. |
| Bloqueados agora | Equipamentos bloqueados aguardando liberação. |

Para estes indicadores, **falha** é uma OS corretiva (de checklist ou avulsa) aberta para um equipamento cadastrado. OS sem equipamento entram nos totais de OS, mas não nos números de equipamento. Por isso, escolha o equipamento ao abrir uma OS avulsa sempre que possível.

### 17.3 Gráficos e tabelas

- **OS abertas e concluídas · 6 meses**: toque em um mês para ver os números e o MTTR. O botão **Ver tabela** mostra os mesmos dados em tabela.
- **OS em aberto por criticidade**: quantas OS abertas há em cada nível.
- **Preventivas que pedem atenção**: planos vencidos ou na antecedência, com o vencimento e a OS.
- **Por equipamento**: falhas, MTTR, MTBF e disponibilidade de cada equipamento, começando pelo de menor disponibilidade.
- **Por setor**: aparece quando o filtro inclui mais de um setor.

### 17.4 Como interpretar

- **Traço (—) no lugar do número**: não há dados para calcular. Aparece no MTTR e no MTBF quando nenhuma OS corretiva ligada a equipamento foi aberta ou concluída no período; em *dentro do prazo* quando as OS concluídas não tinham prazo; e em *Preventivas no prazo* quando nenhuma preventiva venceu no período.
- **Abertas** com 0 e **Em aberto hoje** com um número maior não é erro: nenhuma OS foi aberta no período escolhido, mas OS de meses anteriores continuam pendentes.
- **Sem criticidade**: OS em aberto sem criticidade preenchida. Enquanto forem muitas, o painel de criticidade não ajuda a priorizar; informe a criticidade em **Editar / acompanhar**.
- **Gráfico de 6 meses**: se as barras de abertas ficam sempre acima das de concluídas, as OS pendentes estão se acumulando.
- **Disponibilidade** baixa indica equipamento muito tempo bloqueado; **MTTR** alto, consertos demorados; **MTBF** baixo, falhas frequentes. Use a lista **Por equipamento** para ver quais puxam esses números.

> **Para o painel mostrar números úteis**
>
> Escolha o **equipamento** ao abrir uma OS avulsa (a OS do pré-uso já sai ligada a ele).
>
> Informe o **prazo** e a **criticidade** das OS.
>
> Cadastre os **planos preventivos** dos equipamentos (capítulo 13).

## 18. Problemas comuns

| O que aconteceu | O que fazer |
| --- | --- |
| Não consigo entrar. | Confira usuário e senha. Se a conta estiver inativa ou você esqueceu a senha, procure um supervisor ou a TI. |
| “Erro de conexão com o servidor.” no celular ou no computador. | Confira se o aparelho está com internet (abra qualquer site). Se estiver, tente de novo em alguns instantes. Para trabalhar assim mesmo, use **Sem internet: continuar como …** (capítulo 4). |
| O primeiro acesso demora e aparece “Conectando ao servidor...”. | Quando o sistema fica um tempo sem uso, o servidor “adormece” e leva até 1 minuto para voltar. Não feche o aplicativo nem toque de novo no botão: ele tenta sozinho e entra assim que o servidor responder. Depois disso ele responde normalmente. |
| “O servidor não respondeu a tempo.” | O servidor não respondeu em cerca de 1 minuto e meio. Confira a internet do aparelho e tente entrar de novo. Para trabalhar assim mesmo, use **Sem internet: continuar como …** (capítulo 4). |
| O celular não deixa instalar o .apk. | Autorize a instalação de apps desta fonte (passo 3 de 3.3). Se o Play Protect bloquear, use **Mais detalhes › Instalar assim mesmo**. |
| “App não instalado” ao atualizar no celular. | Primeiro confira em **Sincronização** que não há pendências. Depois desinstale a versão anterior e instale o novo .apk. |
| O Windows bloqueou o instalador. | Na tela “O Windows protegeu o computador”, clique em **Mais informações › Executar assim mesmo**. Se o antivírus da empresa bloquear, procure a TI. |
| A câmera não abre para ler o QR. | Permita o uso da câmera (3.3). Se não der, digite a TAG em **Ou digite a TAG do equipamento**. |
| O QR não encontra o equipamento. | Confira se a TAG está cadastrada e se o equipamento é de um setor seu. Se a etiqueta estiver danificada, imprima outra (11.2). |
| O setor não aparece na lista. | Ele está inativo ou não foi cadastrado. Peça a um supervisor para verificar a tela Setores. |
| A tela está vazia ou carregando sem parar. | Verifique a conexão e atualize a página uma vez. Se continuar, anote a mensagem e avise o suporte. |
| Não encontro um checklist. | Operadores só veem fichas dos seus setores. Confirme o código e o setor, ou peça a um supervisor para verificar. Sem internet, só aparecem as fichas já carregadas no aparelho. |
| Não aparecem os botões de editar ou excluir. | Sua conta não tem essa permissão. Peça a um supervisor para revisar. |
| “Usuário sem permissão para esta operação.” | A ação exige uma permissão que você não tem. Fale com um supervisor. |
| “Sem permissão para … de outra área.” | Operadores só cadastram e alteram informações dos seus setores. |
| Não consigo abrir a OS. | Confira se a ficha tem setor e se há gestor ativo nesse setor. |
| Não consigo finalizar a inspeção. | Leia a mensagem: falta o equipamento, uma resposta obrigatória, uma observação de item não conforme, uma OS ou a assinatura. |
| O equipamento ficou bloqueado. | Não use o equipamento. Corrija pela OS aberta e peça a liberação a quem tem a permissão (11.4). |
| Uma pendência aparece como “Recusada” na Sincronização. | Leia o motivo, corrija (por exemplo, reative o gestor) e toque em **Tentar de novo**. Se o registro não for mais necessário, toque em **Descartar**. |
| “Erro ao salvar inspeção no banco de dados.” | Verifique a conexão e tente novamente. Não use “Carregar” do histórico para regravar uma inspeção já finalizada. |
| O e-mail da OS está FALHOU. | Confira o e-mail do gestor, use o botão de reenvio e avise o gestor por outro canal. Se persistir, avise a TI. |
| A OS preventiva não foi aberta. | Veja se o plano está ativo e se há aviso vermelho de gestor. Toque em **Gerar OS** para tentar na hora. |
| “A senha deve ter ao menos 12 caracteres.” | Ao criar um usuário, use uma senha com 12 caracteres ou mais. |
| “Não é possível remover o último supervisor ativo.” | Antes, promova outra pessoa a supervisor. |

Ao pedir ajuda, informe a tela, o que estava tentando fazer, o horário aproximado e a mensagem exibida. **Nunca envie sua senha** a ninguém, nem ao suporte.

## 19. Boas práticas

- Confira o código e a revisão da ficha antes de iniciar a inspeção.
- Responda com base no que você viu na hora, não em inspeções anteriores.
- Escreva irregularidades e correções de forma objetiva: o quê, onde e o que deve ser feito. Uma foto ajuda o gestor.
- Escolha o gestor certo antes de gerar a OS: o e-mail sai automaticamente.
- Defina a criticidade dos itens no cadastro do checklist para que as OS já nasçam com prazo.
- Peça ao gestor um prazo e registre-o na OS; atualize o status conforme o andamento real.
- Faça o pré-uso antes de cada turno e nunca use um equipamento bloqueado.
- Ao abrir uma OS avulsa de equipamento, escolha o equipamento: isso alimenta o MTBF e o MTTR.
- Mantenha atualizados os e-mails dos gestores e os setores ativos.
- Depois de trabalhar sem internet, confira na tela Sincronização que tudo foi enviado.
- Prefira inativar a excluir usuários, gestores, setores e equipamentos.
- Se uma gravação der erro, confira se o registro foi criado antes de repetir, para não duplicar OS.

## 20. Glossário

| Termo | Significado |
| --- | --- |
| Checklist / ficha | Formulário de inspeção com perguntas, criado em Cadastrar Checklist. |
| Inspeção / ronda | Uma vez em que a ficha foi preenchida e finalizada. |
| Pré-uso | Checklist feito antes de usar um equipamento. Pode bloquear o equipamento. |
| Revisão | Versão da ficha. Mude-a sempre que alterar as perguntas. |
| Setor | Área da empresa que usa o aplicativo. Define o que cada pessoa vê e o prazo das OS. |
| Não conforme (NC) | Resposta que indica um problema. Exige observação e OS. |
| Item crítico | Item do pré-uso que bloqueia o equipamento quando fica não conforme. |
| Criticidade | Gravidade do problema (Baixa, Média, Alta ou Crítica). Define o prazo da OS. |
| OS (Ordem de Serviço) | Pedido de correção enviado ao gestor do setor. Pode vir de checklist, ser avulsa ou preventiva. |
| OS avulsa | OS aberta à mão, sem checklist, para uma corretiva. |
| Plano preventivo | Manutenção periódica de um equipamento, que abre OS sozinha. |
| TAG | Código do equipamento (ex.: EMP-03), gravado no QR da etiqueta. |
| Bloqueio | Situação de um equipamento que não pode ser usado até ser liberado. |
| MTTR | Tempo médio de reparo: da abertura à conclusão das OS corretivas. |
| MTBF | Tempo médio entre falhas de um equipamento. |
| Disponibilidade | Porcentagem do tempo em que o equipamento não esteve bloqueado. |
| Pendência / sincronização | Registro feito sem internet que aguarda envio; sincronizar é enviá-lo ao servidor. |
| Gestor por área | Pessoa que recebe as OS de um setor. Não precisa ter login. |
| Meta mensal | Quantas inspeções de uma ficha devem ser feitas por mês. |
| Operador | Usuário que vê e trabalha apenas com os seus setores. |
| Supervisor | Usuário que administra usuários e setores. Vê só os seus setores, como o operador. |
| Titular / Auxiliar | Perfil de assinatura do usuário, definido pelo supervisor. |
