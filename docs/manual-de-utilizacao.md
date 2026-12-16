# Manual de Utilização — Checklist Digital

Inspeções, Ordens de Serviço e acompanhamento de metas.  
Painel Industrial · versão do aplicativo **v01.04.12-2026** · edição de dezembro de 2026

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
- [7. Gestores por área](#7-gestores-por-área)
- [8. Cadastrar e manter checklists](#8-cadastrar-e-manter-checklists)
- [9. Responder uma inspeção](#9-responder-uma-inspeção)
- [10. Acompanhar Ordens de Serviço](#10-acompanhar-ordens-de-serviço)
- [11. Como funcionam os avisos por e-mail](#11-como-funcionam-os-avisos-por-e-mail)
- [12. Dashboard de checklists](#12-dashboard-de-checklists)
- [13. Problemas comuns](#13-problemas-comuns)
- [14. Boas práticas](#14-boas-práticas)
- [15. Glossário](#15-glossário)

## 1. O que é o Checklist Digital

O Checklist Digital substitui as fichas de inspeção em papel. Com ele você:

- cria as fichas de inspeção (os *checklists*) com as perguntas que precisam ser verificadas;
- responde as inspeções pelo computador, tablet ou celular;
- abre uma **Ordem de Serviço (OS)** sempre que encontra algo fora do padrão (um item *Não Conforme*);
- avisa por e-mail o gestor responsável pela área e acompanha prazo, andamento e fotos da correção;
- consulta no **Dashboard** quantas inspeções foram feitas em relação à meta do mês.

Todas as informações (fichas, inspeções, gestores, OS e usuários) ficam guardadas no servidor da empresa. Por isso o aplicativo precisa de conexão com a rede ou a internet para funcionar.

## 2. Visão geral: como tudo se encaixa

O uso do aplicativo segue uma ordem natural. Os primeiros passos são feitos uma única vez (ou quando algo muda); os últimos fazem parte da rotina.

| Etapa | O que fazer | Tela | Quem costuma fazer |
| --- | --- | --- | --- |
| 1 | Cadastrar as pessoas que vão usar o sistema e definir o que cada uma pode fazer. | Gerenciar Usuários | Supervisor |
| 2 | Cadastrar os gestores de cada área, que vão receber as OS. | Gestores por Área | Supervisor ou responsável da área |
| 3 | Criar as fichas de inspeção, com perguntas e meta mensal. | Cadastrar Checklist | Responsável da área |
| 4 | Fazer as inspeções e abrir OS para os itens não conformes. | Responder Checklist | Inspetor / operador |
| 5 | Informar prazo, atualizar andamento e registrar fotos das correções. | Solicitações de OS | Gestor / responsável |
| 6 | Acompanhar o cumprimento das metas de inspeção. | Dashboard de Checklists | Liderança |

> **Dica**
>
> Antes de fazer a primeira inspeção de uma área nova, confirme que existe pelo menos um **gestor ativo** cadastrado para essa área. Sem ele não é possível abrir OS, e uma inspeção com item não conforme não pode ser finalizada.

## 3. Antes de começar

### 3.1 O que você precisa

- O aplicativo instalado no celular ou no computador (veja 3.3 e 3.4), ou o link do aplicativo fornecido pela empresa, para usar pelo navegador.
- Um **usuário** e uma **senha** criados por um supervisor do sistema.
- Conexão com a internet: Wi-Fi (da empresa, de casa ou outro) ou dados móveis (4G/5G). O aplicativo funciona dentro e fora da empresa.

### 3.2 Formas de usar o aplicativo

O Checklist Digital tem as mesmas telas e os mesmos dados em qualquer forma de uso. Tudo o que é gravado em uma delas aparece nas outras, porque as informações ficam no servidor da empresa.

| Forma de uso | Arquivo de instalação | Requisitos |
| --- | --- | --- |
| **Celular ou tablet Android** | Checklist-Digital-v01.04.12-2026.apk | Android 7.0 ou mais recente e internet (Wi-Fi ou 4G/5G). |
| **Computador Windows** | Checklist-Digital-Setup-1.4.12.exe | Windows 10 ou 11 (64 bits) com internet. |
| **Navegador** | Não precisa instalar. | Link fornecido pela empresa (Chrome ou Edge recomendados). |

Os arquivos de instalação são distribuídos pela TI ou pelo responsável pelo sistema (por e-mail, pasta compartilhada, Drive ou mensagem). Instale apenas arquivos recebidos por esses canais oficiais.

> **Não há versão para iPhone**
>
> Por enquanto o aplicativo não está disponível para iPhone ou iPad. Nesses aparelhos, use o link no navegador.

### 3.3 Instalar no celular Android

Como o aplicativo é da empresa e não está na Play Store, a instalação é feita pelo arquivo **.apk**. Na primeira vez, o Android pede uma autorização extra. Isso é normal.

1. Abra no celular a mensagem, o e-mail ou a pasta onde está o arquivo **Checklist-Digital-v01.04.12-2026.apk** e toque nele para baixar.
2. Quando o download terminar, toque em **Abrir** (ou abra o arquivo pelo app **Arquivos**, na pasta **Downloads**).
3. Se aparecer o aviso *“Por segurança, seu telefone não tem permissão para instalar apps desconhecidos desta fonte”*, toque em **Configurações**, ligue a opção **Permitir desta fonte** e volte com a seta do celular.
4. Toque em **Instalar**.
5. Se o **Google Play Protect** mostrar um aviso de app desconhecido, toque em **Mais detalhes** e depois em **Instalar assim mesmo**. O aviso aparece porque o app não veio da Play Store.
6. Ao final, toque em **Abrir**. O ícone **Checklist Digital** (emblema vermelho com a letra F) passa a aparecer na lista de aplicativos.
7. Faça o login normalmente (capítulo 4).

> **Dica**
>
> Depois de instalar, você pode desligar de novo a opção **Permitir desta fonte** em Configurações. O aplicativo continua funcionando.

> **⚠️ Fotos das OS no celular**
>
> No aplicativo do celular, a câmera pode ser usada direto para as fotos de antes e depois da correção. As fotos ficam guardadas apenas no próprio celular (veja 10.4).

### 3.4 Instalar no computador Windows

1. Copie o arquivo **Checklist-Digital-Setup-1.4.12.exe** para o computador (por exemplo, para a pasta **Downloads**) e dê dois cliques nele.
2. Se aparecer a tela azul *“O Windows protegeu o computador”*, clique em **Mais informações** e depois em **Executar assim mesmo**. O aviso aparece porque o instalador é interno da empresa.
3. Se o instalador perguntar para quem instalar, escolha **Somente para mim**. Assim não é preciso senha de administrador.
4. Confirme a pasta de instalação (a sugerida pode ser mantida) e clique em **Instalar**.
5. Clique em **Concluir**. O aplicativo abre em seguida, se a opção de executar estiver marcada.

O instalador cria o atalho **Checklist Digital** na **Área de Trabalho** e no **Menu Iniciar**. O aplicativo abre em uma janela própria, com as mesmas telas do navegador. Para imprimir fichas e OS, use os botões de impressão das telas, como no navegador.

### 3.5 Atualizar ou desinstalar

| O que fazer | No celular Android | No computador Windows |
| --- | --- | --- |
| **Atualizar** para uma nova versão | Instale o novo arquivo .apk por cima do atual, seguindo os passos de 3.3. Não é preciso desinstalar antes. | Execute o novo instalador (.exe) e siga os passos de 3.4. A versão anterior é substituída. |
| **Desinstalar** | Toque e segure o ícone do Checklist Digital e escolha **Desinstalar** (ou vá em Configurações › Apps). | Abra **Configurações › Aplicativos**, procure **Checklist Digital** e clique em **Desinstalar**. |
| **Ver a versão instalada** | No menu lateral do aplicativo, abaixo de “Painel Industrial”. | No menu lateral do aplicativo, abaixo de “Painel Industrial”. |

> **⚠️ O que se perde ao desinstalar**
>
> Inspeções, OS, checklists e cadastros ficam no servidor e **não se perdem**. Já as **fotos das OS** ficam guardadas no aparelho e são apagadas junto com o aplicativo. Você também precisará fazer login de novo.

### 3.6 Tipos de usuário: Operador e Supervisor

Cada pessoa tem um **nível de acesso** e pertence a uma **área** (por exemplo: Produção, Logística, SESMT). Isso define o que ela enxerga no aplicativo:

| Nível | O que enxerga | Observações |
| --- | --- | --- |
| **Operador** | Somente os checklists, inspeções, gestores e OS da **sua própria área**. | Só pode cadastrar ou alterar informações da sua área. |
| **Supervisor** | Informações de **todas as áreas**. | É o único nível que pode gerenciar usuários. O sistema sempre mantém pelo menos um supervisor ativo. |

Além do nível, cada usuário recebe permissões individuais: quais telas pode usar e se pode **editar** ou **excluir** cada tipo de cadastro. Se você tentar fazer algo sem permissão, verá a mensagem *“Usuário sem permissão para esta operação.”* Nesse caso, fale com um supervisor.

> **Letras maiúsculas**
>
> O aplicativo converte automaticamente para MAIÚSCULAS o que você digita na maioria dos campos (login, nomes, descrições, respostas e observações). Isso é normal e padroniza as informações. E-mails, telefones e senhas não são alterados.

## 4. Entrar no sistema

1. Abra o aplicativo pelo ícone **Checklist Digital** (no celular ou no computador) ou pelo link no navegador.
2. No campo **Usuário ou E-mail**, digite seu usuário (não importa se em maiúsculas ou minúsculas).
3. No campo **Senha**, digite sua senha. Para conferir o que digitou, toque no ícone do **olho** ao lado do campo.
4. Toque em **ENTRAR NO SISTEMA**. O botão só fica disponível quando os dois campos estão preenchidos.
5. Aparece a mensagem *“Login realizado com sucesso!”* e o aplicativo abre a tela **Cadastrar Checklist**.

#### Se não conseguir entrar

| Mensagem | O que significa e o que fazer |
| --- | --- |
| Usuário ou senha inválidos. | Confira o que digitou. Se a conta foi desativada, ela também não entra: fale com um supervisor. |
| Erro de conexão com o servidor. | O aplicativo não conseguiu falar com o servidor. Verifique sua conexão e tente de novo em alguns instantes. |

#### Esqueceu a senha?

Toque em **Esqueceu a senha?**. O aplicativo mostrará a orientação *“Para redefinir sua senha, contate o setor de TI.”* Não existe troca automática de senha: um supervisor ou a TI define uma nova senha para você.

> **⚠️ Segurança**
>
> Não compartilhe sua senha. Tudo o que é feito no aplicativo fica registrado com o nome de quem fez (inspeções, abertura e acompanhamento de OS). Em computadores compartilhados, feche o navegador ao terminar.

## 5. Navegar pelo aplicativo

Toque no botão de **menu** (três linhas, no canto superior esquerdo) para abrir o menu lateral **Painel Industrial**. Ele mostra as telas do sistema:

| Item do menu | Para que serve |
| --- | --- |
| **Responder Checklist** | Fazer uma inspeção, abrir OS de itens não conformes e consultar o histórico. |
| **Cadastrar Checklist** | Criar, pesquisar, alterar, imprimir e excluir fichas de inspeção. |
| **Gerenciar Usuários** | Criar e manter as contas de acesso e permissões (somente supervisores). |
| **Gestores por Área** | Cadastrar quem recebe as OS de cada área. |
| **Solicitações de OS** | Acompanhar prazos, andamento, fotos e histórico das OS. |
| **Dashboard de Checklists** | Ver as metas de inspeção do mês e a evolução dos últimos meses. |

O menu mostra todas as telas para todos. Se você abrir uma tela para a qual não tem permissão, ela aparecerá vazia ou com uma mensagem de permissão, e os botões de adicionar, editar ou excluir não serão exibidos.

## 6. Gerenciar usuários

> **Quem pode usar esta tela**
>
> Somente usuários com nível **Supervisor** e com a permissão de gerenciar usuários. Para os demais, a lista não é carregada.

### 6.1 Entender a lista

Cada linha mostra o nome, o login, a área, o perfil de assinatura, o nível de acesso, se a pessoa pode assinar e a situação (**Ativo** em verde ou **Inativo** em cinza). Ao lado ficam os botões:

- **Lápis**: editar o usuário;
- **Liga/desliga**: ativar ou inativar a conta (um usuário inativo não consegue entrar);
- **Lixeira** (vermelha): excluir o usuário.

### 6.2 Cadastrar um novo usuário

1. Toque no botão **+** no canto superior direito.
2. Preencha **Login** (o usuário que a pessoa vai digitar para entrar, por exemplo a matrícula), **Nome** e **Setor** (a área a que ela pertence).
3. Escolha o **Perfil de assinatura**: *Titular* ou *Auxiliar*.
4. Escolha o **Nível de acesso**: *Operador* (vê só a sua área) ou *Supervisor* (vê todas e administra usuários).
5. Digite a **Senha inicial**, com **no mínimo 12 caracteres**. Entregue-a à pessoa de forma segura.
6. Ajuste as chaves **Pode assinar** e **Ativo**.
7. Em **Acesso às telas**, marque as telas que a pessoa poderá usar.
8. Em **Permissões para editar e excluir**, marque, para cada cadastro (Checklist, Gestores por área, Usuários e Ordens de Serviço), se ela pode **Editar** e/ou **Excluir**.
9. Toque em **Cadastrar usuário**.

### 6.3 Permissões disponíveis

| Permissão | O que libera |
| --- | --- |
| Responder checklist | Fazer inspeções, abrir OS a partir da inspeção e ver o histórico. |
| Cadastrar checklist | Criar novas fichas de inspeção. |
| Gestores por área | Ver e cadastrar gestores. |
| Ordens de Serviço | Ver a tela de Solicitações de OS. |
| Gerenciar usuários | Criar usuários (somente supervisores). |
| Visualizar Dashboard | Ver o painel de metas. O Dashboard é sempre só de consulta. |
| Editar / Excluir (por cadastro) | Alterar ou apagar checklists, gestores, usuários ou OS. Por exemplo, sem “Editar” em Ordens de Serviço a pessoa só consegue consultar as OS, sem informar prazo, status ou fotos. |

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

## 7. Gestores por área

O **gestor por área** é a pessoa que recebe as Ordens de Serviço daquela área. Ele não precisa ter usuário no aplicativo: basta estar cadastrado com nome, área, e-mail e WhatsApp.

### 7.1 Cadastrar um gestor

1. Abra **Gestores por Área** no menu.
2. Toque no botão **+** no canto superior direito.
3. Preencha **Nome do gestor**, **Área/setor**, **E-mail** e **WhatsApp com DDD** (ex.: +55 11 99999-9999).
4. Deixe **Cadastro ativo** ligado para que ele possa ser escolhido nas novas OS.
5. Toque em **Salvar gestor**.

> **⚠️ Importante: o nome da área precisa ser igual**
>
> O aplicativo liga o checklist ao gestor pelo **nome da área**. Escreva a área exatamente igual nos dois cadastros (por exemplo, “PRODUÇÃO” no checklist e “PRODUÇÃO” no gestor). Se estiverem diferentes, o gestor não aparecerá na hora de abrir a OS.

### 7.2 Editar, inativar ou excluir

- Toque no **lápis** para alterar os dados. Para tirar alguém das novas OS sem apagar o cadastro, desligue **Cadastro ativo**.
- Toque na **lixeira** e confirme para excluir. As OS já abertas para esse gestor continuam registradas.
- O e-mail da OS é enviado para o endereço cadastrado aqui: mantenha-o sempre atualizado.

## 8. Cadastrar e manter checklists

O **checklist** é a ficha de inspeção: um cabeçalho (código, descrição, revisão, área e meta) e a lista de perguntas.

### 8.1 Criar um novo checklist

1. Abra **Cadastrar Checklist**. O título da tela será *Criar Novo Formulário*.
2. Preencha o **Código** (ex.: 000002). Ele identifica a ficha e **não pode ser alterado depois**.
3. Preencha a **Descrição** (ex.: Checklist Diário) e a **Revisão** (ex.: 02-10-2026), que indica a versão da ficha.
4. Preencha a **Área responsável**, exatamente com o mesmo nome usado em Gestores por Área.
5. Informe a **Meta mensal de inspeções** (quantas vezes por mês a ficha deve ser preenchida). Use **0** se ainda não houver meta.
6. Toque em **Adicionar Linha** para cada pergunta ou título de seção e preencha as linhas (veja 8.2).
7. Toque em **SALVAR NOVO CHECKLIST**. A mensagem *“Checklist salvo no banco de dados com sucesso!”* confirma a gravação.

### 8.2 Montar as perguntas

Cada linha tem um **ID** (o número do item, como 1 ou 1.1), a **Descrição ou Pergunta** e o **tipo de resposta**:

| Tipo de resposta | Como aparece na inspeção | Quando usar |
| --- | --- | --- |
| Apenas Título de Seção | Um título destacado, sem campo para responder. | Para separar grupos de perguntas (ex.: “1 – EXTINTORES”). |
| Combobox (Status Seleção) | Uma lista suspensa para escolher uma opção. | Muitas opções ou pouco espaço na tela. |
| Radiobox (Opções Visíveis) | Todas as opções visíveis, para tocar em uma. | Poucas opções, como Conforme / Não Conforme. |
| Número | Um campo para digitar um valor. | Medições: temperatura, pressão, quantidade. |
| Texto Livre | Um campo para escrever. | Respostas abertas e descrições. |

- Para **Combobox** e **Radiobox**, escreva as opções separadas por vírgula. Exemplo: *Conforme,Não Conforme,Não se Aplica*.
- Marque **Resposta Obrigatória?** quando o item não puder ficar em branco. Na inspeção ele aparece com um asterisco (\*).
- Toda pergunta ganha automaticamente um campo de **Observação** na inspeção.
- Para apagar uma linha, toque em **Excluir** no canto da linha.

> **Para a OS funcionar**
>
> Para que o aplicativo reconheça um problema e abra a OS automaticamente, inclua entre as opções a palavra **Não Conforme** (ou a sigla **NC**).

### 8.3 Pesquisar e alterar um checklist

1. Na tela **Cadastrar Checklist**, toque em **Pesquisar**.
2. Digite parte do código, da descrição ou da área. A lista mostra também a revisão e a meta de cada ficha.
3. Toque no **lápis** da ficha desejada. O título muda para *Alterar Formulário Existente*.
4. Faça as alterações. Lembre-se de atualizar a **Revisão** quando mudar as perguntas.
5. Toque em **SALVAR ALTERAÇÕES NO CHECKLIST**.

Para começar outra ficha do zero, toque em **Novo**. Para imprimir a ficha em branco, toque em **Imprimir** e, na janela do navegador, escolha a impressora ou **Salvar como PDF**.

### 8.4 Excluir um checklist

Na janela de pesquisa, toque na **lixeira** e confirme. Só aparece para quem tem a permissão de excluir checklist.

> **⚠️ Atenção**
>
> A exclusão é permanente. Antes de excluir, confirme com o responsável da área que a ficha não será mais usada. Se a ficha só mudou, prefira alterá-la e atualizar a revisão.

## 9. Responder uma inspeção

### 9.1 Escolher a ficha

1. Abra **Responder Checklist** no menu.
2. Toque no quadro **Selecione o Checklist** (*Tocar para pesquisar...*).
3. Digite o código ou o nome e toque na ficha desejada.
4. Confira no cabeçalho a descrição, o **Código** e a **Revisão** antes de começar.

### 9.2 Preencher as respostas

- Responda cada pergunta conforme o tipo: escolher na lista, tocar em uma opção, digitar um número ou escrever.
- Itens com **\*** são obrigatórios. Se ficarem em branco, aparece *“Este campo é de preenchimento obrigatório.”*
- Use o campo **Observação** para justificar ou detalhar o que encontrou.
- A barra **Progresso da Auditoria**, no topo, mostra quanto da ficha já foi respondido.

### 9.3 Quando encontrar um problema (Não Conforme)

Ao marcar **Não Conforme** (ou **NC**) em um item, três coisas acontecem:

1. A **Observação** daquele item passa a ser obrigatória.
2. Abre-se automaticamente a janela **Gerar OS do item não conforme**, mostrando o checklist, o item e a área.
3. Você precisa gerar a OS desse item antes de finalizar a inspeção.

Na janela da OS:

1. Em **Gestor responsável**, escolha a pessoa. Aparecem apenas os gestores **ativos** da área do checklist.
2. Em **Irregularidade identificada**, descreva o problema: o que está errado e onde. Se você já tiver escrito uma observação, ela vem preenchida aqui.
3. Em **Correção solicitada**, explique com clareza o que precisa ser feito.
4. Toque em **Gerar OS automaticamente**. Aparece *“OS registrada. O envio do e-mail está na fila do servidor.”*
5. No item, aparece a nota verde **OS OS-2026-00012 gerada para este item** (o número varia).

Se fechar a janela sem gerar a OS, toque no botão **Completar dados da Ordem de Serviço** que aparece no item para abri-la novamente.

> **⚠️ Não aparece nenhum gestor?**
>
> • Se a ficha não tiver área, aparece: *“Defina a área responsável no cadastro deste checklist antes de solicitar uma OS.”*
>
> • Se não houver gestor ativo, aparece: *“Cadastre um gestor ativo para a área … antes de solicitar a OS.”*
>
> Peça a quem tem acesso que corrija o cadastro (capítulos 7 e 8) e tente novamente.

### 9.4 Campos finais da ficha

- **9. Outras observações importantes da ronda**: escreva informações gerais que não pertencem a um item. Pode ficar em branco.
- **10. Teve alguma O.S. aberta?**: é preenchido **automaticamente** com o item e o número de cada OS gerada nesta inspeção. Não é possível digitar nele.

### 9.5 Finalizar

Toque em **GRAVAR E FINALIZAR INSPEÇÃO**. Antes de gravar, o aplicativo confere:

| Situação | Mensagem exibida |
| --- | --- |
| Item não conforme sem OS | *Abra e confirme a OS do item … antes de finalizar a inspeção.* (a janela da OS se abre) |
| Item obrigatório em branco | *Por favor, preencha todos os campos obrigatórios marcados com (\*)* |
| Não Conforme sem observação | *A observação é obrigatória para o item … marcado como “Não Conforme”* |

Com tudo certo, aparece *“Inspeção gravada e finalizada com sucesso!”* e a ficha é limpa para a próxima inspeção. A inspeção fica registrada com a data, a hora e o seu nome como responsável.

### 9.6 Botões de ação da tela

Logo abaixo do campo de seleção da ficha há uma fileira de ícones:

| Ícone | Nome | O que faz |
| --- | --- | --- |
| Duas folhas | Clonar | Cria uma cópia da ficha com um novo código (que você informa). A cópia recebe “(CÓPIA)” na descrição. O código não pode estar vazio nem já existir. |
| Lápis | Editar | Abre a ficha na tela Cadastrar Checklist para alterar as perguntas. |
| Lixeira | Excluir | Apaga a **ficha** (não a inspeção) depois de confirmação. É permanente. |
| Impressora | Imprimir | Gera a ficha em PDF para imprimir ou salvar. |
| Relógio | Histórico | Abre o Histórico de Inspeções (veja 9.7). |

O botão **Limpar Ficha**, no cabeçalho, apaga na hora todas as respostas e observações ainda não gravadas, **sem pedir confirmação**. Use com cuidado.

### 9.7 Histórico de inspeções

1. Toque no ícone de **relógio** (Histórico).
2. Pesquise por código, nome do checklist, responsável ou data.
3. Cada linha mostra data e hora, responsável e quantidade de respostas gravadas.
4. Toque em **Imprimir** para gerar o PDF daquela inspeção, com as respostas, as observações da ronda e as OS abertas.
5. Toque em **Carregar** para trazer as respostas daquela inspeção para o formulário e consultá-las na tela.

> **⚠️ Cuidado ao usar “Carregar”**
>
> Inspeções finalizadas não são alteradas pelo aplicativo. Use **Carregar** apenas para consultar. Para registrar uma nova ronda, toque em **Limpar Ficha** e responda novamente com a situação atual.

## 10. Acompanhar Ordens de Serviço

Cada OS recebe um número único no formato **OS-ANO-SEQUÊNCIA** (ex.: OS-2026-00012). Ela nasce com status **Pendente**, sem prazo, e é acompanhada na tela **Solicitações de OS**.

### 10.1 Ler a tela

No topo, quatro contadores resumem as OS: **Dentro do prazo**, **Próximas** (do vencimento), **Vencidas** e **Concluídas**. Abaixo, cada OS mostra checklist e item, pergunta, irregularidade, correção solicitada, gestor, solicitante, data de abertura e prazo, além de três etiquetas coloridas:

- **Status**: Pendente, Em andamento ou Concluída;
- **Situação do prazo**: veja a tabela 10.3;
- **E-mail**: PENDENTE (na fila), ENVIADA (entregue ao servidor de e-mail) ou FALHOU.

### 10.2 Atualizar uma OS

1. Toque em **Editar / acompanhar** na OS desejada.
2. Em **Prazo informado pelo gestor**, escolha a data combinada para a correção. O sistema registra quem informou.
3. Em **Status**, escolha **Pendente**, **Em andamento** ou **Concluída**.
4. Em **Observação de acompanhamento**, registre o que foi feito ou combinado (opcional).
5. Toque em **Salvar atualização**. Ao marcar **Concluída**, a data de conclusão é registrada e a janela se fecha.

Cada alteração de prazo, status, observação ou foto vira uma linha no **Histórico de acompanhamento**, com data, hora e nome de quem fez.

> **Somente consulta**
>
> Quem não tem a permissão de editar OS vê o botão **Acompanhar**: consegue ler status, prazo, observações e histórico, mas não altera nada nem adiciona fotos.

### 10.3 Situação do prazo

| Etiqueta | Quando aparece |
| --- | --- |
| Aguardando prazo | Ainda não foi informado um prazo de correção. |
| Dentro do prazo | Faltam mais de 3 dias para o vencimento. |
| Próxima do vencimento | Faltam 3 dias ou menos (incluindo o próprio dia do vencimento). |
| Vencida | A data do prazo já passou e a OS não foi concluída. |
| Concluída | A OS foi marcada como concluída, independentemente do prazo. |

Enquanto a tela de OS estiver aberta, o aplicativo mostra um **alerta de prazo** (ao abrir e depois a cada hora) quando há OS vencidas ou próximas do vencimento. Cada OS é avisada no máximo uma vez por dia neste aparelho. Os alertas não aparecem com o aplicativo fechado.

### 10.4 Fotos de antes e depois

1. Dentro de **Editar / acompanhar**, vá até **Registro fotográfico**.
2. Toque em **Foto antes da correção** ou **Foto após a correção**. No celular, a câmera pode abrir direto.
3. Tire ou escolha a foto. Ela aparece na tela e o fato é registrado no histórico.

> **⚠️ As fotos ficam só neste aparelho**
>
> As fotos são guardadas no navegador do aparelho onde foram adicionadas. Elas **não são enviadas ao servidor** e não aparecem em outro computador ou celular. Se os dados do navegador forem apagados, as fotos se perdem. Se precisar guardar a evidência, salve uma cópia pelo canal oficial da empresa.

### 10.5 Imprimir, reenviar e-mail e excluir

- **Imprimir OS**: gera o documento da OS para imprimir ou salvar em PDF.
- **Avião de papel** (aparece enquanto o e-mail não foi enviado): pede ao servidor uma nova tentativa de envio.
- **Lixeira** (só com permissão de excluir OS): apaga a OS depois de confirmação. As notificações ligadas a ela também são removidas.

## 11. Como funcionam os avisos por e-mail

Quando uma OS é gerada, o próprio servidor envia um e-mail ao gestor escolhido, com o assunto **“Nova Ordem de Serviço OS-… – ÁREA”**. A mensagem traz o número da OS, o checklist, o item, a área, a irregularidade, a correção solicitada, quem abriu e a data de abertura.

- O envio acontece em segundo plano. Por isso a OS aparece primeiro com **E-mail PENDENTE**.
- Se o envio falhar, o servidor tenta de novo sozinho, com intervalos cada vez maiores, até **5 tentativas**. Depois disso, a etiqueta fica **FALHOU**.
- Você pode pedir uma nova tentativa a qualquer momento pelo botão de **reenvio** (avião de papel).
- **ENVIADA** significa que o servidor de e-mail aceitou a mensagem. Não é uma confirmação de leitura.

> **WhatsApp**
>
> O número de WhatsApp do gestor aparece na OS para facilitar o contato, mas o aplicativo **não envia mensagens por WhatsApp**. Se a OS for urgente, avise o gestor também pelo canal combinado na empresa.

## 12. Dashboard de checklists

O Dashboard mostra se as inspeções estão sendo feitas na quantidade prevista. Ele é somente de consulta. Operadores veem os números da sua área; supervisores veem todas.

### 12.1 Escolher o mês

Use as **setas** ao lado do nome do mês ou o campo **Período** para escolher outro mês.

### 12.2 Os quatro números principais

| Indicador | O que mostra |
| --- | --- |
| Previstas | Soma das metas mensais de todos os checklists com meta. |
| Realizadas | Inspeções finalizadas no mês (e quantas delas são de checklists com meta). |
| Cumprimento | Realizadas ÷ previstas, em porcentagem. |
| Pendências | Quantas inspeções ainda faltam para atingir as metas do mês. |

### 12.3 Detalhes

- **Resultado por checklist**: previstas, realizadas, cumprimento (verde quando chega a 100%) e pendências de cada ficha.
- **Resultado por responsável**: quantas inspeções cada pessoa fez e a participação no total.
- **Resultado por período**: gráfico dos últimos 6 meses, comparando as realizadas com a meta.
- **Metas não definidas**: fichas com meta 0. Elas contam como realizadas, mas não entram no cumprimento nem nas pendências.

> **Dica**
>
> Para que uma ficha entre no cálculo de cumprimento, informe a **Meta mensal de inspeções** no cadastro do checklist. A meta atual é usada também para os meses anteriores do gráfico.

## 13. Problemas comuns

| O que aconteceu | O que fazer |
| --- | --- |
| Não consigo entrar. | Confira usuário e senha. Se a conta estiver inativa ou você esqueceu a senha, procure um supervisor ou a TI. |
| “Erro de conexão com o servidor.” no celular ou no computador. | Confira se o aparelho está com internet (abra qualquer site). Se estiver, aguarde 1 minuto e tente de novo (veja a linha abaixo). Se continuar, avise a TI. |
| O primeiro acesso demora ou dá erro de conexão. | Quando o sistema fica um tempo sem uso, o servidor “adormece” e leva até 1 minuto para voltar. Aguarde e tente entrar de novo; depois disso ele responde normalmente. |
| O celular não deixa instalar o .apk. | Autorize a instalação de apps desta fonte (passo 3 de 3.3). Se o Play Protect bloquear, use **Mais detalhes › Instalar assim mesmo**. |
| “App não instalado” ao atualizar no celular. | Desinstale a versão anterior e instale o novo .apk. As informações do servidor não se perdem, mas as fotos das OS salvas no celular, sim. |
| O Windows bloqueou o instalador. | Na tela “O Windows protegeu o computador”, clique em **Mais informações › Executar assim mesmo**. Se o antivírus da empresa bloquear, procure a TI. |
| A tela está vazia ou carregando sem parar. | Verifique a conexão e atualize a página uma vez. Se continuar, anote a mensagem e avise o suporte. |
| Não encontro um checklist. | Operadores só veem fichas da sua área. Confirme o código e a área, ou peça a um supervisor para verificar. |
| Não aparecem os botões de editar ou excluir. | Sua conta não tem essa permissão. Peça a um supervisor para revisar. |
| “Usuário sem permissão para esta operação.” | A ação exige uma permissão que você não tem. Fale com um supervisor. |
| “Sem permissão para … de outra área.” | Operadores só cadastram e alteram informações da própria área. |
| Não consigo abrir a OS. | Confira se a ficha tem área e se há gestor ativo com o mesmo nome de área. |
| Não consigo finalizar a inspeção. | Leia a mensagem: falta uma resposta obrigatória, uma observação de item não conforme ou uma OS. |
| “Erro ao salvar inspeção no banco de dados.” | Verifique a conexão e tente novamente. Não use “Carregar” do histórico para regravar uma inspeção já finalizada. |
| O e-mail da OS está FALHOU. | Confira o e-mail do gestor, use o botão de reenvio e avise o gestor por outro canal. Se persistir, avise a TI. |
| A foto não aparece em outro aparelho. | As fotos ficam apenas no aparelho onde foram adicionadas. |
| “A senha deve ter ao menos 12 caracteres.” | Ao criar um usuário, use uma senha com 12 caracteres ou mais. |
| “Não é possível remover o último supervisor ativo.” | Antes, promova outra pessoa a supervisor. |

Ao pedir ajuda, informe a tela, o que estava tentando fazer, o horário aproximado e a mensagem exibida. **Nunca envie sua senha** a ninguém, nem ao suporte.

## 14. Boas práticas

- Confira o código e a revisão da ficha antes de iniciar a inspeção.
- Responda com base no que você viu na hora, não em inspeções anteriores.
- Escreva irregularidades e correções de forma objetiva: o quê, onde e o que deve ser feito.
- Escolha o gestor certo antes de gerar a OS: o e-mail sai automaticamente.
- Peça ao gestor um prazo e registre-o na OS; atualize o status conforme o andamento real.
- Mantenha atualizados os e-mails dos gestores e as áreas com o mesmo nome em todos os cadastros.
- Prefira inativar a excluir usuários e gestores.
- Se uma gravação der erro, confira se o registro foi criado antes de repetir, para não duplicar OS.

## 15. Glossário

| Termo | Significado |
| --- | --- |
| Checklist / ficha | Formulário de inspeção com perguntas, criado em Cadastrar Checklist. |
| Inspeção / ronda | Uma vez em que a ficha foi preenchida e finalizada. |
| Revisão | Versão da ficha. Mude-a sempre que alterar as perguntas. |
| Não Conforme (NC) | Resposta que indica um problema. Exige observação e OS. |
| OS (Ordem de Serviço) | Pedido de correção de um item não conforme, enviado ao gestor da área. |
| Gestor por área | Pessoa que recebe as OS de uma área. Não precisa ter login. |
| Meta mensal | Quantas inspeções de uma ficha devem ser feitas por mês. |
| Operador | Usuário que vê e trabalha apenas com a própria área. |
| Supervisor | Usuário que vê todas as áreas e administra os usuários. |
| Titular / Auxiliar | Perfil de assinatura do usuário, definido pelo supervisor. |
