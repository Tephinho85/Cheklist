# -*- coding: utf-8 -*-
"""Gera o Manual de Utilização do Checklist Digital em PDF.

Uso (na raiz do projeto):   python docs/gerar_manual.py
Saída padrão: docs/manual-de-utilizacao.pdf (ou o caminho passado como argumento).
Requisitos: Python 3 com reportlab (pip install reportlab) e as fontes Segoe UI do Windows.
"""
import re
import sys
from pathlib import Path
from datetime import date
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
    PageBreak, CondPageBreak, KeepTogether, NextPageTemplate, Flowable
)
from reportlab.platypus.tableofcontents import TableOfContents

DOCS = Path(__file__).resolve().parent
RAIZ = DOCS.parent
OUT = sys.argv[1] if len(sys.argv) > 1 else str(DOCS / "manual-de-utilizacao.pdf")
ICONE = str(RAIZ / "src" / "assets" / "icon" / "favicon.png")
OUT_MD = str(Path(OUT).with_suffix(".md"))
VERSAO = "v01.04.12-2026"  # mesma versão exibida no menu do app (src/app/app.component.html)
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
         "setembro", "outubro", "novembro", "dezembro"]

F = "C:/Windows/Fonts/"
pdfmetrics.registerFont(TTFont("Segoe", F + "segoeui.ttf"))
pdfmetrics.registerFont(TTFont("Segoe-B", F + "segoeuib.ttf"))
pdfmetrics.registerFont(TTFont("Segoe-I", F + "segoeuii.ttf"))
pdfmetrics.registerFont(TTFont("Segoe-BI", F + "segoeuiz.ttf"))
pdfmetrics.registerFont(TTFont("Segoe-L", F + "segoeuil.ttf"))
from reportlab.pdfbase.pdfmetrics import registerFontFamily
registerFontFamily("Segoe", normal="Segoe", bold="Segoe-B", italic="Segoe-I", boldItalic="Segoe-BI")

INK = colors.HexColor("#1F2933")
MUTED = colors.HexColor("#5B6573")
ACCENT = colors.HexColor("#1D4E89")
ACCENT_SOFT = colors.HexColor("#EAF1F9")
LINE = colors.HexColor("#D5DBE3")
WARN = colors.HexColor("#9A5B00")
WARN_SOFT = colors.HexColor("#FFF5E5")
OK = colors.HexColor("#1E6B3A")
OK_SOFT = colors.HexColor("#EAF6EE")

ss = {}
ss["body"] = ParagraphStyle("body", fontName="Segoe", fontSize=10.2, leading=15, textColor=INK, spaceAfter=6)
ss["h1"] = ParagraphStyle("h1", fontName="Segoe-B", fontSize=19, leading=24, textColor=ACCENT, spaceBefore=4, spaceAfter=10)
ss["h2"] = ParagraphStyle("h2", fontName="Segoe-B", fontSize=13, leading=18, textColor=INK, spaceBefore=12, spaceAfter=6)
ss["h3"] = ParagraphStyle("h3", fontName="Segoe-B", fontSize=11, leading=15, textColor=ACCENT, spaceBefore=8, spaceAfter=4)
ss["bullet"] = ParagraphStyle("bullet", parent=ss["body"], leftIndent=16, bulletIndent=4, spaceAfter=3)
ss["step"] = ParagraphStyle("step", parent=ss["body"], leftIndent=22, bulletIndent=2, spaceAfter=4)
ss["cell"] = ParagraphStyle("cell", fontName="Segoe", fontSize=9.2, leading=12.5, textColor=INK)
ss["cellh"] = ParagraphStyle("cellh", fontName="Segoe-B", fontSize=9.2, leading=12.5, textColor=colors.white)
ss["box"] = ParagraphStyle("box", parent=ss["body"], fontSize=9.6, leading=14, spaceAfter=0)
ss["toc1"] = ParagraphStyle("toc1", fontName="Segoe", fontSize=10.5, leading=18, textColor=INK, leftIndent=0)
ss["toc2"] = ParagraphStyle("toc2", fontName="Segoe", fontSize=9.5, leading=14, textColor=MUTED, leftIndent=16)

story = []
NL = chr(10)
md = []  # versão Markdown do manual, montada pelos mesmos helpers do PDF


def m(t):
    """Converte a marcação dos parágrafos do ReportLab para Markdown."""
    t = t.replace("*", r"\*").replace("_", r"\_")
    t = re.sub(r"</?font[^>]*>", "", t)
    t = re.sub(r"<b>(.*?)</b>", r"**\1**", t)
    t = re.sub(r"<i>(.*?)</i>", r"*\1*", t)
    return t


def bloco(linhas):
    md.append(NL.join(linhas) + NL)


class Doc(BaseDocTemplate):
    def afterFlowable(self, fl):
        if isinstance(fl, Paragraph):
            st = fl.style.name
            if st == "h1":
                self.notify("TOCEntry", (0, fl.getPlainText(), self.page))
            elif st == "h2":
                self.notify("TOCEntry", (1, fl.getPlainText(), self.page))


def P(t, s="body"):
    return Paragraph(t, ss[s])


def H1(t):
    story.append(CondPageBreak(70 * mm))
    story.append(P(t, "h1"))
    bloco([f"## {m(t)}"])


def H2(t):
    story.append(P(t, "h2"))
    bloco([f"### {m(t)}"])


def H3(t):
    story.append(P(t, "h3"))
    bloco([f"#### {m(t)}"])


def T(t):
    story.append(P(t))
    bloco([m(t)])


def bullets(items):
    for i in items:
        story.append(Paragraph(i, ss["bullet"], bulletText="•"))
    story.append(Spacer(1, 4))
    bloco([f"- {m(i)}" for i in items])


def steps(items):
    for n, i in enumerate(items, 1):
        story.append(Paragraph(i, ss["step"], bulletText=f"{n}."))
    story.append(Spacer(1, 4))
    bloco([f"{n}. {m(i)}" for n, i in enumerate(items, 1)])


def box(title, text, kind="info"):
    fg, bg = {"info": (ACCENT, ACCENT_SOFT), "warn": (WARN, WARN_SOFT), "ok": (OK, OK_SOFT)}[kind]
    content = [Paragraph(f'<font name="Segoe-B" color="{fg.hexval()}">{title}</font>', ss["box"])]
    for t in (text if isinstance(text, list) else [text]):
        content.append(Paragraph(t, ss["box"]))
    tbl = Table([[content]], colWidths=[170 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("LINEBEFORE", (0, 0), (0, -1), 3, fg),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(Spacer(1, 4))
    story.append(KeepTogether(tbl))
    story.append(Spacer(1, 8))
    linhas = [f"> **{'⚠️ ' if kind == 'warn' else ''}{m(title)}**"]
    for t in (text if isinstance(text, list) else [text]):
        linhas += [">", f"> {m(t)}"]
    bloco(linhas)


def table(header, rows, widths):
    data = [[Paragraph(h, ss["cellh"]) for h in header]]
    for r in rows:
        data.append([Paragraph(c, ss["cell"]) for c in r])
    tbl = Table(data, colWidths=[w * mm for w in widths], repeatRows=1)
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), ACCENT),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor("#F6F8FA")))
    tbl.setStyle(TableStyle(style))
    story.append(Spacer(1, 2))
    story.append(tbl)
    story.append(Spacer(1, 10))
    cel = lambda c: m(c).replace("|", r"\|")
    linhas = ["| " + " | ".join(cel(h) for h in header) + " |",
              "| " + " | ".join("---" for _ in header) + " |"]
    linhas += ["| " + " | ".join(cel(c) for c in r) + " |" for r in rows]
    bloco(linhas)


def b(t):
    return f"<b>{t}</b>"


# ---------------------------------------------------------------- Páginas
def cover(c, doc):
    w, h = A4
    c.saveState()
    c.setFillColor(ACCENT)
    c.rect(0, h - 120 * mm, w, 120 * mm, stroke=0, fill=1)
    icon = ICONE
    c.drawImage(icon, w - 22 * mm - 36 * mm, h - 78 * mm, 36 * mm, 36 * mm, mask="auto")
    c.setFillColor(colors.white)
    c.setFont("Segoe-L", 13)
    c.drawString(22 * mm, h - 45 * mm, "MANUAL DE UTILIZAÇÃO")
    c.setFont("Segoe-B", 34)
    c.drawString(22 * mm, h - 64 * mm, "Checklist Digital")
    c.setFont("Segoe", 13)
    c.drawString(22 * mm, h - 76 * mm, "Inspeções, Ordens de Serviço e acompanhamento de metas")
    c.setFont("Segoe-L", 10.5)
    c.drawString(22 * mm, h - 104 * mm, f"Painel Industrial · versão do aplicativo {VERSAO}")
    c.setFillColor(INK)
    c.setFont("Segoe-B", 12)
    c.drawString(22 * mm, h - 145 * mm, "Para quem é este manual")
    c.setFont("Segoe", 10.5)
    y = h - 154 * mm
    for line in [
        "Para todas as pessoas que usam o aplicativo no dia a dia: quem faz as inspeções,",
        "quem acompanha e corrige as Ordens de Serviço e quem administra os cadastros.",
        "Não é preciso nenhum conhecimento técnico para seguir as instruções.",
    ]:
        c.drawString(22 * mm, y, line)
        y -= 6 * mm
    c.setFont("Segoe-B", 12)
    c.drawString(22 * mm, h - 190 * mm, "Como ler")
    c.setFont("Segoe", 10.5)
    y = h - 199 * mm
    for line in [
        "Os nomes de botões e telas aparecem em negrito, exatamente como no aplicativo.",
        "Os quadros azuis trazem dicas, os laranja trazem cuidados importantes.",
        "Se tiver pressa, comece pelo capítulo 2 (Visão geral) e vá direto à tarefa que precisa.",
    ]:
        c.drawString(22 * mm, y, line)
        y -= 6 * mm
    c.setFillColor(MUTED)
    c.setFont("Segoe", 9)
    hoje = date.today()
    c.drawString(22 * mm, 20 * mm, f"Edição de {MESES[hoje.month - 1]} de {hoje.year}")
    c.restoreState()


def normal_page(c, doc):
    w, h = A4
    c.saveState()
    c.setStrokeColor(LINE)
    c.setLineWidth(0.6)
    c.line(20 * mm, h - 15 * mm, w - 20 * mm, h - 15 * mm)
    c.setFont("Segoe", 8.5)
    c.setFillColor(MUTED)
    c.drawString(20 * mm, h - 12 * mm, "Checklist Digital · Manual de Utilização")
    c.line(20 * mm, 14 * mm, w - 20 * mm, 14 * mm)
    c.drawRightString(w - 20 * mm, 9 * mm, f"Página {doc.page}")
    c.restoreState()


doc = Doc(OUT, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm,
          topMargin=22 * mm, bottomMargin=20 * mm,
          title="Manual de Utilização — Checklist Digital",
          author="Checklist Digital", subject="Manual do usuário")
frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")
doc.addPageTemplates([
    PageTemplate(id="cover", frames=[frame], onPage=cover),
    PageTemplate(id="normal", frames=[frame], onPage=normal_page),
])

story.append(NextPageTemplate("normal"))
story.append(PageBreak())

# ---------------------------------------------------------------- Sumário
story.append(Paragraph("Sumário", ParagraphStyle("tit", parent=ss["h1"])))
toc = TableOfContents()
toc.levelStyles = [ss["toc1"], ss["toc2"]]
toc.dotsMinLevel = 0
story.append(toc)
story.append(PageBreak())

# ---------------------------------------------------------------- 1
H1("1. O que é o Checklist Digital")
T("O Checklist Digital substitui as fichas de inspeção em papel. Com ele você:")
bullets([
    "cria as fichas de inspeção (os <i>checklists</i>) com as perguntas que precisam ser verificadas;",
    "responde as inspeções pelo computador, tablet ou celular;",
    "abre uma <b>Ordem de Serviço (OS)</b> sempre que encontra algo fora do padrão (um item <i>Não Conforme</i>);",
    "avisa por e-mail o gestor responsável pela área e acompanha prazo, andamento e fotos da correção;",
    "consulta no <b>Dashboard</b> quantas inspeções foram feitas em relação à meta do mês.",
])
T("Todas as informações (fichas, inspeções, gestores, OS e usuários) ficam guardadas no servidor da empresa. "
  "Por isso o aplicativo precisa de conexão com a rede ou a internet para funcionar.")

# ---------------------------------------------------------------- 2
H1("2. Visão geral: como tudo se encaixa")
T("O uso do aplicativo segue uma ordem natural. Os primeiros passos são feitos uma única vez (ou quando algo muda); "
  "os últimos fazem parte da rotina.")
table(["Etapa", "O que fazer", "Tela", "Quem costuma fazer"], [
    ["1", "Cadastrar as pessoas que vão usar o sistema e definir o que cada uma pode fazer.", "Gerenciar Usuários", "Supervisor"],
    ["2", "Cadastrar os gestores de cada área, que vão receber as OS.", "Gestores por Área", "Supervisor ou responsável da área"],
    ["3", "Criar as fichas de inspeção, com perguntas e meta mensal.", "Cadastrar Checklist", "Responsável da área"],
    ["4", "Fazer as inspeções e abrir OS para os itens não conformes.", "Responder Checklist", "Inspetor / operador"],
    ["5", "Informar prazo, atualizar andamento e registrar fotos das correções.", "Solicitações de OS", "Gestor / responsável"],
    ["6", "Acompanhar o cumprimento das metas de inspeção.", "Dashboard de Checklists", "Liderança"],
], [14, 78, 38, 40])
box("Dica", "Antes de fazer a primeira inspeção de uma área nova, confirme que existe pelo menos um "
    "<b>gestor ativo</b> cadastrado para essa área. Sem ele não é possível abrir OS, e uma inspeção com item "
    "não conforme não pode ser finalizada.")

# ---------------------------------------------------------------- 3
H1("3. Antes de começar")
H2("3.1 O que você precisa")
bullets([
    "O aplicativo instalado no celular ou no computador (veja 3.3 e 3.4), ou o link do aplicativo fornecido pela empresa, para usar pelo navegador.",
    "Um <b>usuário</b> e uma <b>senha</b> criados por um supervisor do sistema.",
    "Conexão com a internet: Wi-Fi (da empresa, de casa ou outro) ou dados móveis (4G/5G). O aplicativo funciona dentro e fora da empresa.",
])
H2("3.2 Formas de usar o aplicativo")
T("O Checklist Digital tem as mesmas telas e os mesmos dados em qualquer forma de uso. Tudo o que é gravado em uma "
  "delas aparece nas outras, porque as informações ficam no servidor da empresa.")
table(["Forma de uso", "Arquivo de instalação", "Requisitos"], [
    ["<b>Celular ou tablet Android</b>", "Checklist-Digital-v01.04.12-2026.apk", "Android 7.0 ou mais recente e internet (Wi-Fi ou 4G/5G)."],
    ["<b>Computador Windows</b>", "Checklist-Digital-Setup-1.4.12.exe", "Windows 10 ou 11 (64 bits) com internet."],
    ["<b>Navegador</b>", "Não precisa instalar.", "Link fornecido pela empresa (Chrome ou Edge recomendados)."],
], [45, 68, 57])
T("Os arquivos de instalação são distribuídos pela TI ou pelo responsável pelo sistema (por e-mail, pasta "
  "compartilhada, Drive ou mensagem). Instale apenas arquivos recebidos por esses canais oficiais.")
box("Não há versão para iPhone", "Por enquanto o aplicativo não está disponível para iPhone ou iPad. Nesses aparelhos, use o link no navegador.")

H2("3.3 Instalar no celular Android")
T("Como o aplicativo é da empresa e não está na Play Store, a instalação é feita pelo arquivo <b>.apk</b>. "
  "Na primeira vez, o Android pede uma autorização extra. Isso é normal.")
steps([
    "Abra no celular a mensagem, o e-mail ou a pasta onde está o arquivo <b>Checklist-Digital-v01.04.12-2026.apk</b> e toque nele para baixar.",
    "Quando o download terminar, toque em <b>Abrir</b> (ou abra o arquivo pelo app <b>Arquivos</b>, na pasta <b>Downloads</b>).",
    "Se aparecer o aviso <i>“Por segurança, seu telefone não tem permissão para instalar apps desconhecidos desta fonte”</i>, toque em <b>Configurações</b>, ligue a opção <b>Permitir desta fonte</b> e volte com a seta do celular.",
    "Toque em <b>Instalar</b>.",
    "Se o <b>Google Play Protect</b> mostrar um aviso de app desconhecido, toque em <b>Mais detalhes</b> e depois em <b>Instalar assim mesmo</b>. O aviso aparece porque o app não veio da Play Store.",
    "Ao final, toque em <b>Abrir</b>. O ícone <b>Checklist Digital</b> (emblema vermelho com a letra F) passa a aparecer na lista de aplicativos.",
    "Faça o login normalmente (capítulo 4).",
])
box("Dica", "Depois de instalar, você pode desligar de novo a opção <b>Permitir desta fonte</b> em Configurações. "
    "O aplicativo continua funcionando.")
box("Fotos das OS no celular", "No aplicativo do celular, a câmera pode ser usada direto para as fotos de antes e depois "
    "da correção. As fotos ficam guardadas apenas no próprio celular (veja 10.4).", "warn")

H2("3.4 Instalar no computador Windows")
steps([
    "Copie o arquivo <b>Checklist-Digital-Setup-1.4.12.exe</b> para o computador (por exemplo, para a pasta <b>Downloads</b>) e dê dois cliques nele.",
    "Se aparecer a tela azul <i>“O Windows protegeu o computador”</i>, clique em <b>Mais informações</b> e depois em <b>Executar assim mesmo</b>. O aviso aparece porque o instalador é interno da empresa.",
    "Se o instalador perguntar para quem instalar, escolha <b>Somente para mim</b>. Assim não é preciso senha de administrador.",
    "Confirme a pasta de instalação (a sugerida pode ser mantida) e clique em <b>Instalar</b>.",
    "Clique em <b>Concluir</b>. O aplicativo abre em seguida, se a opção de executar estiver marcada.",
])
T("O instalador cria o atalho <b>Checklist Digital</b> na <b>Área de Trabalho</b> e no <b>Menu Iniciar</b>. O aplicativo "
  "abre em uma janela própria, com as mesmas telas do navegador. Para imprimir fichas e OS, use os botões de "
  "impressão das telas, como no navegador.")

H2("3.5 Atualizar ou desinstalar")
table(["O que fazer", "No celular Android", "No computador Windows"], [
    ["<b>Atualizar</b> para uma nova versão",
     "Instale o novo arquivo .apk por cima do atual, seguindo os passos de 3.3. Não é preciso desinstalar antes.",
     "Execute o novo instalador (.exe) e siga os passos de 3.4. A versão anterior é substituída."],
    ["<b>Desinstalar</b>",
     "Toque e segure o ícone do Checklist Digital e escolha <b>Desinstalar</b> (ou vá em Configurações › Apps).",
     "Abra <b>Configurações › Aplicativos</b>, procure <b>Checklist Digital</b> e clique em <b>Desinstalar</b>."],
    ["<b>Ver a versão instalada</b>",
     "No menu lateral do aplicativo, abaixo de “Painel Industrial”.",
     "No menu lateral do aplicativo, abaixo de “Painel Industrial”."],
], [38, 66, 66])
box("O que se perde ao desinstalar", "Inspeções, OS, checklists e cadastros ficam no servidor e <b>não se perdem</b>. "
    "Já as <b>fotos das OS</b> ficam guardadas no aparelho e são apagadas junto com o aplicativo. Você também "
    "precisará fazer login de novo.", "warn")

H2("3.6 Tipos de usuário: Operador e Supervisor")
T("Cada pessoa tem um <b>nível de acesso</b> e pertence a uma <b>área</b> (por exemplo: Produção, Logística, SESMT). "
  "Isso define o que ela enxerga no aplicativo:")
table(["Nível", "O que enxerga", "Observações"], [
    ["<b>Operador</b>", "Somente os checklists, inspeções, gestores e OS da <b>sua própria área</b>.",
     "Só pode cadastrar ou alterar informações da sua área."],
    ["<b>Supervisor</b>", "Informações de <b>todas as áreas</b>.",
     "É o único nível que pode gerenciar usuários. O sistema sempre mantém pelo menos um supervisor ativo."],
], [30, 70, 70])
T("Além do nível, cada usuário recebe permissões individuais: quais telas pode usar e se pode <b>editar</b> "
  "ou <b>excluir</b> cada tipo de cadastro. Se você tentar fazer algo sem permissão, verá a mensagem "
  "<i>“Usuário sem permissão para esta operação.”</i> Nesse caso, fale com um supervisor.")
box("Letras maiúsculas", "O aplicativo converte automaticamente para MAIÚSCULAS o que você digita na maioria dos "
    "campos (login, nomes, descrições, respostas e observações). Isso é normal e padroniza as informações. "
    "E-mails, telefones e senhas não são alterados.")

# ---------------------------------------------------------------- 4
H1("4. Entrar no sistema")
steps([
    "Abra o aplicativo pelo ícone <b>Checklist Digital</b> (no celular ou no computador) ou pelo link no navegador.",
    "No campo <b>Usuário ou E-mail</b>, digite seu usuário (não importa se em maiúsculas ou minúsculas).",
    "No campo <b>Senha</b>, digite sua senha. Para conferir o que digitou, toque no ícone do <b>olho</b> ao lado do campo.",
    "Toque em <b>ENTRAR NO SISTEMA</b>. O botão só fica disponível quando os dois campos estão preenchidos.",
    "Aparece a mensagem <i>“Login realizado com sucesso!”</i> e o aplicativo abre a tela <b>Cadastrar Checklist</b>.",
])
H3("Se não conseguir entrar")
table(["Mensagem", "O que significa e o que fazer"], [
    ["Usuário ou senha inválidos.", "Confira o que digitou. Se a conta foi desativada, ela também não entra: fale com um supervisor."],
    ["Erro de conexão com o servidor.", "O aplicativo não conseguiu falar com o servidor. Verifique sua conexão e tente de novo em alguns instantes."],
], [60, 110])
H3("Esqueceu a senha?")
T("Toque em <b>Esqueceu a senha?</b>. O aplicativo mostrará a orientação <i>“Para redefinir sua senha, contate o setor de TI.”</i> "
  "Não existe troca automática de senha: um supervisor ou a TI define uma nova senha para você.")
box("Segurança", "Não compartilhe sua senha. Tudo o que é feito no aplicativo fica registrado com o nome de quem "
    "fez (inspeções, abertura e acompanhamento de OS). Em computadores compartilhados, feche o navegador ao terminar.", "warn")

# ---------------------------------------------------------------- 5
H1("5. Navegar pelo aplicativo")
T("Toque no botão de <b>menu</b> (três linhas, no canto superior esquerdo) para abrir o menu lateral <b>Painel Industrial</b>. "
  "Ele mostra as telas do sistema:")
table(["Item do menu", "Para que serve"], [
    ["<b>Responder Checklist</b>", "Fazer uma inspeção, abrir OS de itens não conformes e consultar o histórico."],
    ["<b>Cadastrar Checklist</b>", "Criar, pesquisar, alterar, imprimir e excluir fichas de inspeção."],
    ["<b>Gerenciar Usuários</b>", "Criar e manter as contas de acesso e permissões (somente supervisores)."],
    ["<b>Gestores por Área</b>", "Cadastrar quem recebe as OS de cada área."],
    ["<b>Solicitações de OS</b>", "Acompanhar prazos, andamento, fotos e histórico das OS."],
    ["<b>Dashboard de Checklists</b>", "Ver as metas de inspeção do mês e a evolução dos últimos meses."],
], [55, 115])
T("O menu mostra todas as telas para todos. Se você abrir uma tela para a qual não tem permissão, ela aparecerá vazia "
  "ou com uma mensagem de permissão, e os botões de adicionar, editar ou excluir não serão exibidos.")

# ---------------------------------------------------------------- 6
H1("6. Gerenciar usuários")
box("Quem pode usar esta tela", "Somente usuários com nível <b>Supervisor</b> e com a permissão de gerenciar usuários. "
    "Para os demais, a lista não é carregada.")
H2("6.1 Entender a lista")
T("Cada linha mostra o nome, o login, a área, o perfil de assinatura, o nível de acesso, se a pessoa pode assinar "
  "e a situação (<b>Ativo</b> em verde ou <b>Inativo</b> em cinza). Ao lado ficam os botões:")
bullets([
    "<b>Lápis</b>: editar o usuário;",
    "<b>Liga/desliga</b>: ativar ou inativar a conta (um usuário inativo não consegue entrar);",
    "<b>Lixeira</b> (vermelha): excluir o usuário.",
])
H2("6.2 Cadastrar um novo usuário")
steps([
    "Toque no botão <b>+</b> no canto superior direito.",
    "Preencha <b>Login</b> (o usuário que a pessoa vai digitar para entrar, por exemplo a matrícula), <b>Nome</b> e <b>Setor</b> (a área a que ela pertence).",
    "Escolha o <b>Perfil de assinatura</b>: <i>Titular</i> ou <i>Auxiliar</i>.",
    "Escolha o <b>Nível de acesso</b>: <i>Operador</i> (vê só a sua área) ou <i>Supervisor</i> (vê todas e administra usuários).",
    "Digite a <b>Senha inicial</b>, com <b>no mínimo 12 caracteres</b>. Entregue-a à pessoa de forma segura.",
    "Ajuste as chaves <b>Pode assinar</b> e <b>Ativo</b>.",
    "Em <b>Acesso às telas</b>, marque as telas que a pessoa poderá usar.",
    "Em <b>Permissões para editar e excluir</b>, marque, para cada cadastro (Checklist, Gestores por área, Usuários e Ordens de Serviço), se ela pode <b>Editar</b> e/ou <b>Excluir</b>.",
    "Toque em <b>Cadastrar usuário</b>.",
])
H2("6.3 Permissões disponíveis")
table(["Permissão", "O que libera"], [
    ["Responder checklist", "Fazer inspeções, abrir OS a partir da inspeção e ver o histórico."],
    ["Cadastrar checklist", "Criar novas fichas de inspeção."],
    ["Gestores por área", "Ver e cadastrar gestores."],
    ["Ordens de Serviço", "Ver a tela de Solicitações de OS."],
    ["Gerenciar usuários", "Criar usuários (somente supervisores)."],
    ["Visualizar Dashboard", "Ver o painel de metas. O Dashboard é sempre só de consulta."],
    ["Editar / Excluir (por cadastro)", "Alterar ou apagar checklists, gestores, usuários ou OS. Por exemplo, sem “Editar” em Ordens de Serviço a pessoa só consegue consultar as OS, sem informar prazo, status ou fotos."],
], [50, 120])
H2("6.4 Alterar, inativar ou excluir")
steps([
    "Toque no <b>lápis</b> do usuário, faça as alterações e toque em <b>Salvar alterações</b>.",
    "Para trocar a senha, preencha <b>Nova senha (opcional)</b>. Se deixar em branco, a senha atual continua valendo.",
    "Para bloquear o acesso sem apagar o cadastro, use o botão <b>liga/desliga</b>. Prefira inativar a excluir: o histórico fica mais claro.",
    "Para excluir, toque na <b>lixeira</b> e confirme.",
])
box("Regras de proteção", [
    "• Você não pode alterar o seu próprio nível de acesso, nem inativar ou excluir a sua própria conta.",
    "• O sistema não permite remover, rebaixar ou inativar o <b>último supervisor ativo</b>, para que nunca fique sem administrador.",
], "warn")

# ---------------------------------------------------------------- 7
H1("7. Gestores por área")
T("O <b>gestor por área</b> é a pessoa que recebe as Ordens de Serviço daquela área. Ele não precisa ter usuário no "
  "aplicativo: basta estar cadastrado com nome, área, e-mail e WhatsApp.")
H2("7.1 Cadastrar um gestor")
steps([
    "Abra <b>Gestores por Área</b> no menu.",
    "Toque no botão <b>+</b> no canto superior direito.",
    "Preencha <b>Nome do gestor</b>, <b>Área/setor</b>, <b>E-mail</b> e <b>WhatsApp com DDD</b> (ex.: +55 11 99999-9999).",
    "Deixe <b>Cadastro ativo</b> ligado para que ele possa ser escolhido nas novas OS.",
    "Toque em <b>Salvar gestor</b>.",
])
box("Importante: o nome da área precisa ser igual", "O aplicativo liga o checklist ao gestor pelo <b>nome da área</b>. "
    "Escreva a área exatamente igual nos dois cadastros (por exemplo, “PRODUÇÃO” no checklist e “PRODUÇÃO” no gestor). "
    "Se estiverem diferentes, o gestor não aparecerá na hora de abrir a OS.", "warn")
H2("7.2 Editar, inativar ou excluir")
bullets([
    "Toque no <b>lápis</b> para alterar os dados. Para tirar alguém das novas OS sem apagar o cadastro, desligue <b>Cadastro ativo</b>.",
    "Toque na <b>lixeira</b> e confirme para excluir. As OS já abertas para esse gestor continuam registradas.",
    "O e-mail da OS é enviado para o endereço cadastrado aqui: mantenha-o sempre atualizado.",
])

# ---------------------------------------------------------------- 8
H1("8. Cadastrar e manter checklists")
T("O <b>checklist</b> é a ficha de inspeção: um cabeçalho (código, descrição, revisão, área e meta) e a lista de perguntas.")
H2("8.1 Criar um novo checklist")
steps([
    "Abra <b>Cadastrar Checklist</b>. O título da tela será <i>Criar Novo Formulário</i>.",
    "Preencha o <b>Código</b> (ex.: 000002). Ele identifica a ficha e <b>não pode ser alterado depois</b>.",
    "Preencha a <b>Descrição</b> (ex.: Checklist Diário) e a <b>Revisão</b> (ex.: 02-10-2026), que indica a versão da ficha.",
    "Preencha a <b>Área responsável</b>, exatamente com o mesmo nome usado em Gestores por Área.",
    "Informe a <b>Meta mensal de inspeções</b> (quantas vezes por mês a ficha deve ser preenchida). Use <b>0</b> se ainda não houver meta.",
    "Toque em <b>Adicionar Linha</b> para cada pergunta ou título de seção e preencha as linhas (veja 8.2).",
    "Toque em <b>SALVAR NOVO CHECKLIST</b>. A mensagem <i>“Checklist salvo no banco de dados com sucesso!”</i> confirma a gravação.",
])
H2("8.2 Montar as perguntas")
T("Cada linha tem um <b>ID</b> (o número do item, como 1 ou 1.1), a <b>Descrição ou Pergunta</b> e o <b>tipo de resposta</b>:")
table(["Tipo de resposta", "Como aparece na inspeção", "Quando usar"], [
    ["Apenas Título de Seção", "Um título destacado, sem campo para responder.", "Para separar grupos de perguntas (ex.: “1 – EXTINTORES”)."],
    ["Combobox (Status Seleção)", "Uma lista suspensa para escolher uma opção.", "Muitas opções ou pouco espaço na tela."],
    ["Radiobox (Opções Visíveis)", "Todas as opções visíveis, para tocar em uma.", "Poucas opções, como Conforme / Não Conforme."],
    ["Número", "Um campo para digitar um valor.", "Medições: temperatura, pressão, quantidade."],
    ["Texto Livre", "Um campo para escrever.", "Respostas abertas e descrições."],
], [42, 64, 64])
bullets([
    "Para <b>Combobox</b> e <b>Radiobox</b>, escreva as opções separadas por vírgula. Exemplo: <i>Conforme,Não Conforme,Não se Aplica</i>.",
    "Marque <b>Resposta Obrigatória?</b> quando o item não puder ficar em branco. Na inspeção ele aparece com um asterisco (*).",
    "Toda pergunta ganha automaticamente um campo de <b>Observação</b> na inspeção.",
    "Para apagar uma linha, toque em <b>Excluir</b> no canto da linha.",
])
box("Para a OS funcionar", "Para que o aplicativo reconheça um problema e abra a OS automaticamente, inclua entre as opções "
    "a palavra <b>Não Conforme</b> (ou a sigla <b>NC</b>).")
H2("8.3 Pesquisar e alterar um checklist")
steps([
    "Na tela <b>Cadastrar Checklist</b>, toque em <b>Pesquisar</b>.",
    "Digite parte do código, da descrição ou da área. A lista mostra também a revisão e a meta de cada ficha.",
    "Toque no <b>lápis</b> da ficha desejada. O título muda para <i>Alterar Formulário Existente</i>.",
    "Faça as alterações. Lembre-se de atualizar a <b>Revisão</b> quando mudar as perguntas.",
    "Toque em <b>SALVAR ALTERAÇÕES NO CHECKLIST</b>.",
])
T("Para começar outra ficha do zero, toque em <b>Novo</b>. Para imprimir a ficha em branco, toque em <b>Imprimir</b> e, na "
  "janela do navegador, escolha a impressora ou <b>Salvar como PDF</b>.")
H2("8.4 Excluir um checklist")
T("Na janela de pesquisa, toque na <b>lixeira</b> e confirme. Só aparece para quem tem a permissão de excluir checklist.")
box("Atenção", "A exclusão é permanente. Antes de excluir, confirme com o responsável da área que a ficha não será mais "
    "usada. Se a ficha só mudou, prefira alterá-la e atualizar a revisão.", "warn")

# ---------------------------------------------------------------- 9
H1("9. Responder uma inspeção")
H2("9.1 Escolher a ficha")
steps([
    "Abra <b>Responder Checklist</b> no menu.",
    "Toque no quadro <b>Selecione o Checklist</b> (<i>Tocar para pesquisar...</i>).",
    "Digite o código ou o nome e toque na ficha desejada.",
    "Confira no cabeçalho a descrição, o <b>Código</b> e a <b>Revisão</b> antes de começar.",
])
H2("9.2 Preencher as respostas")
bullets([
    "Responda cada pergunta conforme o tipo: escolher na lista, tocar em uma opção, digitar um número ou escrever.",
    "Itens com <b>*</b> são obrigatórios. Se ficarem em branco, aparece <i>“Este campo é de preenchimento obrigatório.”</i>",
    "Use o campo <b>Observação</b> para justificar ou detalhar o que encontrou.",
    "A barra <b>Progresso da Auditoria</b>, no topo, mostra quanto da ficha já foi respondido.",
])
H2("9.3 Quando encontrar um problema (Não Conforme)")
T("Ao marcar <b>Não Conforme</b> (ou <b>NC</b>) em um item, três coisas acontecem:")
steps([
    "A <b>Observação</b> daquele item passa a ser obrigatória.",
    "Abre-se automaticamente a janela <b>Gerar OS do item não conforme</b>, mostrando o checklist, o item e a área.",
    "Você precisa gerar a OS desse item antes de finalizar a inspeção.",
])
T("Na janela da OS:")
steps([
    "Em <b>Gestor responsável</b>, escolha a pessoa. Aparecem apenas os gestores <b>ativos</b> da área do checklist.",
    "Em <b>Irregularidade identificada</b>, descreva o problema: o que está errado e onde. Se você já tiver escrito uma observação, ela vem preenchida aqui.",
    "Em <b>Correção solicitada</b>, explique com clareza o que precisa ser feito.",
    "Toque em <b>Gerar OS automaticamente</b>. Aparece <i>“OS registrada. O envio do e-mail está na fila do servidor.”</i>",
    "No item, aparece a nota verde <b>OS OS-2026-00012 gerada para este item</b> (o número varia).",
])
T("Se fechar a janela sem gerar a OS, toque no botão <b>Completar dados da Ordem de Serviço</b> que aparece no item para abri-la novamente.")
box("Não aparece nenhum gestor?", [
    "• Se a ficha não tiver área, aparece: <i>“Defina a área responsável no cadastro deste checklist antes de solicitar uma OS.”</i>",
    "• Se não houver gestor ativo, aparece: <i>“Cadastre um gestor ativo para a área … antes de solicitar a OS.”</i>",
    "Peça a quem tem acesso que corrija o cadastro (capítulos 7 e 8) e tente novamente.",
], "warn")
H2("9.4 Campos finais da ficha")
bullets([
    "<b>9. Outras observações importantes da ronda</b>: escreva informações gerais que não pertencem a um item. Pode ficar em branco.",
    "<b>10. Teve alguma O.S. aberta?</b>: é preenchido <b>automaticamente</b> com o item e o número de cada OS gerada nesta inspeção. Não é possível digitar nele.",
])
H2("9.5 Finalizar")
T("Toque em <b>GRAVAR E FINALIZAR INSPEÇÃO</b>. Antes de gravar, o aplicativo confere:")
table(["Situação", "Mensagem exibida"], [
    ["Item não conforme sem OS", "<i>Abra e confirme a OS do item … antes de finalizar a inspeção.</i> (a janela da OS se abre)"],
    ["Item obrigatório em branco", "<i>Por favor, preencha todos os campos obrigatórios marcados com (*)</i>"],
    ["Não Conforme sem observação", "<i>A observação é obrigatória para o item … marcado como “Não Conforme”</i>"],
], [55, 115])
T("Com tudo certo, aparece <i>“Inspeção gravada e finalizada com sucesso!”</i> e a ficha é limpa para a próxima inspeção. "
  "A inspeção fica registrada com a data, a hora e o seu nome como responsável.")
H2("9.6 Botões de ação da tela")
T("Logo abaixo do campo de seleção da ficha há uma fileira de ícones:")
table(["Ícone", "Nome", "O que faz"], [
    ["Duas folhas", "Clonar", "Cria uma cópia da ficha com um novo código (que você informa). A cópia recebe “(CÓPIA)” na descrição. O código não pode estar vazio nem já existir."],
    ["Lápis", "Editar", "Abre a ficha na tela Cadastrar Checklist para alterar as perguntas."],
    ["Lixeira", "Excluir", "Apaga a <b>ficha</b> (não a inspeção) depois de confirmação. É permanente."],
    ["Impressora", "Imprimir", "Gera a ficha em PDF para imprimir ou salvar."],
    ["Relógio", "Histórico", "Abre o Histórico de Inspeções (veja 9.7)."],
], [28, 24, 118])
T("O botão <b>Limpar Ficha</b>, no cabeçalho, apaga na hora todas as respostas e observações ainda não gravadas, "
  "<b>sem pedir confirmação</b>. Use com cuidado.")
H2("9.7 Histórico de inspeções")
steps([
    "Toque no ícone de <b>relógio</b> (Histórico).",
    "Pesquise por código, nome do checklist, responsável ou data.",
    "Cada linha mostra data e hora, responsável e quantidade de respostas gravadas.",
    "Toque em <b>Imprimir</b> para gerar o PDF daquela inspeção, com as respostas, as observações da ronda e as OS abertas.",
    "Toque em <b>Carregar</b> para trazer as respostas daquela inspeção para o formulário e consultá-las na tela.",
])
box("Cuidado ao usar “Carregar”", "Inspeções finalizadas não são alteradas pelo aplicativo. Use <b>Carregar</b> apenas para "
    "consultar. Para registrar uma nova ronda, toque em <b>Limpar Ficha</b> e responda novamente com a situação atual.", "warn")

# ---------------------------------------------------------------- 10
H1("10. Acompanhar Ordens de Serviço")
T("Cada OS recebe um número único no formato <b>OS-ANO-SEQUÊNCIA</b> (ex.: OS-2026-00012). Ela nasce com status "
  "<b>Pendente</b>, sem prazo, e é acompanhada na tela <b>Solicitações de OS</b>.")
H2("10.1 Ler a tela")
T("No topo, quatro contadores resumem as OS: <b>Dentro do prazo</b>, <b>Próximas</b> (do vencimento), <b>Vencidas</b> e "
  "<b>Concluídas</b>. Abaixo, cada OS mostra checklist e item, pergunta, irregularidade, correção solicitada, gestor, "
  "solicitante, data de abertura e prazo, além de três etiquetas coloridas:")
bullets([
    "<b>Status</b>: Pendente, Em andamento ou Concluída;",
    "<b>Situação do prazo</b>: veja a tabela 10.3;",
    "<b>E-mail</b>: PENDENTE (na fila), ENVIADA (entregue ao servidor de e-mail) ou FALHOU.",
])
H2("10.2 Atualizar uma OS")
steps([
    "Toque em <b>Editar / acompanhar</b> na OS desejada.",
    "Em <b>Prazo informado pelo gestor</b>, escolha a data combinada para a correção. O sistema registra quem informou.",
    "Em <b>Status</b>, escolha <b>Pendente</b>, <b>Em andamento</b> ou <b>Concluída</b>.",
    "Em <b>Observação de acompanhamento</b>, registre o que foi feito ou combinado (opcional).",
    "Toque em <b>Salvar atualização</b>. Ao marcar <b>Concluída</b>, a data de conclusão é registrada e a janela se fecha.",
])
T("Cada alteração de prazo, status, observação ou foto vira uma linha no <b>Histórico de acompanhamento</b>, com data, hora e nome de quem fez.")
box("Somente consulta", "Quem não tem a permissão de editar OS vê o botão <b>Acompanhar</b>: consegue ler status, prazo, "
    "observações e histórico, mas não altera nada nem adiciona fotos.")
H2("10.3 Situação do prazo")
table(["Etiqueta", "Quando aparece"], [
    ["Aguardando prazo", "Ainda não foi informado um prazo de correção."],
    ["Dentro do prazo", "Faltam mais de 3 dias para o vencimento."],
    ["Próxima do vencimento", "Faltam 3 dias ou menos (incluindo o próprio dia do vencimento)."],
    ["Vencida", "A data do prazo já passou e a OS não foi concluída."],
    ["Concluída", "A OS foi marcada como concluída, independentemente do prazo."],
], [50, 120])
T("Enquanto a tela de OS estiver aberta, o aplicativo mostra um <b>alerta de prazo</b> (ao abrir e depois a cada hora) "
  "quando há OS vencidas ou próximas do vencimento. Cada OS é avisada no máximo uma vez por dia neste aparelho. "
  "Os alertas não aparecem com o aplicativo fechado.")
H2("10.4 Fotos de antes e depois")
steps([
    "Dentro de <b>Editar / acompanhar</b>, vá até <b>Registro fotográfico</b>.",
    "Toque em <b>Foto antes da correção</b> ou <b>Foto após a correção</b>. No celular, a câmera pode abrir direto.",
    "Tire ou escolha a foto. Ela aparece na tela e o fato é registrado no histórico.",
])
box("As fotos ficam só neste aparelho", "As fotos são guardadas no navegador do aparelho onde foram adicionadas. Elas "
    "<b>não são enviadas ao servidor</b> e não aparecem em outro computador ou celular. Se os dados do navegador forem "
    "apagados, as fotos se perdem. Se precisar guardar a evidência, salve uma cópia pelo canal oficial da empresa.", "warn")
H2("10.5 Imprimir, reenviar e-mail e excluir")
bullets([
    "<b>Imprimir OS</b>: gera o documento da OS para imprimir ou salvar em PDF.",
    "<b>Avião de papel</b> (aparece enquanto o e-mail não foi enviado): pede ao servidor uma nova tentativa de envio.",
    "<b>Lixeira</b> (só com permissão de excluir OS): apaga a OS depois de confirmação. As notificações ligadas a ela também são removidas.",
])

# ---------------------------------------------------------------- 11
H1("11. Como funcionam os avisos por e-mail")
T("Quando uma OS é gerada, o próprio servidor envia um e-mail ao gestor escolhido, com o assunto "
  "<b>“Nova Ordem de Serviço OS-… – ÁREA”</b>. A mensagem traz o número da OS, o checklist, o item, a área, a "
  "irregularidade, a correção solicitada, quem abriu e a data de abertura.")
bullets([
    "O envio acontece em segundo plano. Por isso a OS aparece primeiro com <b>E-mail PENDENTE</b>.",
    "Se o envio falhar, o servidor tenta de novo sozinho, com intervalos cada vez maiores, até <b>5 tentativas</b>. Depois disso, a etiqueta fica <b>FALHOU</b>.",
    "Você pode pedir uma nova tentativa a qualquer momento pelo botão de <b>reenvio</b> (avião de papel).",
    "<b>ENVIADA</b> significa que o servidor de e-mail aceitou a mensagem. Não é uma confirmação de leitura.",
])
box("WhatsApp", "O número de WhatsApp do gestor aparece na OS para facilitar o contato, mas o aplicativo "
    "<b>não envia mensagens por WhatsApp</b>. Se a OS for urgente, avise o gestor também pelo canal combinado na empresa.")

# ---------------------------------------------------------------- 12
H1("12. Dashboard de checklists")
T("O Dashboard mostra se as inspeções estão sendo feitas na quantidade prevista. Ele é somente de consulta. "
  "Operadores veem os números da sua área; supervisores veem todas.")
H2("12.1 Escolher o mês")
T("Use as <b>setas</b> ao lado do nome do mês ou o campo <b>Período</b> para escolher outro mês.")
H2("12.2 Os quatro números principais")
table(["Indicador", "O que mostra"], [
    ["Previstas", "Soma das metas mensais de todos os checklists com meta."],
    ["Realizadas", "Inspeções finalizadas no mês (e quantas delas são de checklists com meta)."],
    ["Cumprimento", "Realizadas ÷ previstas, em porcentagem."],
    ["Pendências", "Quantas inspeções ainda faltam para atingir as metas do mês."],
], [40, 130])
H2("12.3 Detalhes")
bullets([
    "<b>Resultado por checklist</b>: previstas, realizadas, cumprimento (verde quando chega a 100%) e pendências de cada ficha.",
    "<b>Resultado por responsável</b>: quantas inspeções cada pessoa fez e a participação no total.",
    "<b>Resultado por período</b>: gráfico dos últimos 6 meses, comparando as realizadas com a meta.",
    "<b>Metas não definidas</b>: fichas com meta 0. Elas contam como realizadas, mas não entram no cumprimento nem nas pendências.",
])
box("Dica", "Para que uma ficha entre no cálculo de cumprimento, informe a <b>Meta mensal de inspeções</b> no cadastro do checklist. "
    "A meta atual é usada também para os meses anteriores do gráfico.")

# ---------------------------------------------------------------- 13
H1("13. Problemas comuns")
table(["O que aconteceu", "O que fazer"], [
    ["Não consigo entrar.", "Confira usuário e senha. Se a conta estiver inativa ou você esqueceu a senha, procure um supervisor ou a TI."],
    ["“Erro de conexão com o servidor.” no celular ou no computador.", "Confira se o aparelho está com internet (abra qualquer site). Se estiver, aguarde 1 minuto e tente de novo (veja a linha abaixo). Se continuar, avise a TI."],
    ["O primeiro acesso demora ou dá erro de conexão.", "Quando o sistema fica um tempo sem uso, o servidor “adormece” e leva até 1 minuto para voltar. Aguarde e tente entrar de novo; depois disso ele responde normalmente."],
    ["O celular não deixa instalar o .apk.", "Autorize a instalação de apps desta fonte (passo 3 de 3.3). Se o Play Protect bloquear, use <b>Mais detalhes › Instalar assim mesmo</b>."],
    ["“App não instalado” ao atualizar no celular.", "Desinstale a versão anterior e instale o novo .apk. As informações do servidor não se perdem, mas as fotos das OS salvas no celular, sim."],
    ["O Windows bloqueou o instalador.", "Na tela “O Windows protegeu o computador”, clique em <b>Mais informações › Executar assim mesmo</b>. Se o antivírus da empresa bloquear, procure a TI."],
    ["A tela está vazia ou carregando sem parar.", "Verifique a conexão e atualize a página uma vez. Se continuar, anote a mensagem e avise o suporte."],
    ["Não encontro um checklist.", "Operadores só veem fichas da sua área. Confirme o código e a área, ou peça a um supervisor para verificar."],
    ["Não aparecem os botões de editar ou excluir.", "Sua conta não tem essa permissão. Peça a um supervisor para revisar."],
    ["“Usuário sem permissão para esta operação.”", "A ação exige uma permissão que você não tem. Fale com um supervisor."],
    ["“Sem permissão para … de outra área.”", "Operadores só cadastram e alteram informações da própria área."],
    ["Não consigo abrir a OS.", "Confira se a ficha tem área e se há gestor ativo com o mesmo nome de área."],
    ["Não consigo finalizar a inspeção.", "Leia a mensagem: falta uma resposta obrigatória, uma observação de item não conforme ou uma OS."],
    ["“Erro ao salvar inspeção no banco de dados.”", "Verifique a conexão e tente novamente. Não use “Carregar” do histórico para regravar uma inspeção já finalizada."],
    ["O e-mail da OS está FALHOU.", "Confira o e-mail do gestor, use o botão de reenvio e avise o gestor por outro canal. Se persistir, avise a TI."],
    ["A foto não aparece em outro aparelho.", "As fotos ficam apenas no aparelho onde foram adicionadas."],
    ["“A senha deve ter ao menos 12 caracteres.”", "Ao criar um usuário, use uma senha com 12 caracteres ou mais."],
    ["“Não é possível remover o último supervisor ativo.”", "Antes, promova outra pessoa a supervisor."],
], [62, 108])
T("Ao pedir ajuda, informe a tela, o que estava tentando fazer, o horário aproximado e a mensagem exibida. "
  "<b>Nunca envie sua senha</b> a ninguém, nem ao suporte.")

# ---------------------------------------------------------------- 14
H1("14. Boas práticas")
bullets([
    "Confira o código e a revisão da ficha antes de iniciar a inspeção.",
    "Responda com base no que você viu na hora, não em inspeções anteriores.",
    "Escreva irregularidades e correções de forma objetiva: o quê, onde e o que deve ser feito.",
    "Escolha o gestor certo antes de gerar a OS: o e-mail sai automaticamente.",
    "Peça ao gestor um prazo e registre-o na OS; atualize o status conforme o andamento real.",
    "Mantenha atualizados os e-mails dos gestores e as áreas com o mesmo nome em todos os cadastros.",
    "Prefira inativar a excluir usuários e gestores.",
    "Se uma gravação der erro, confira se o registro foi criado antes de repetir, para não duplicar OS.",
])

# ---------------------------------------------------------------- 15
H1("15. Glossário")
table(["Termo", "Significado"], [
    ["Checklist / ficha", "Formulário de inspeção com perguntas, criado em Cadastrar Checklist."],
    ["Inspeção / ronda", "Uma vez em que a ficha foi preenchida e finalizada."],
    ["Revisão", "Versão da ficha. Mude-a sempre que alterar as perguntas."],
    ["Não Conforme (NC)", "Resposta que indica um problema. Exige observação e OS."],
    ["OS (Ordem de Serviço)", "Pedido de correção de um item não conforme, enviado ao gestor da área."],
    ["Gestor por área", "Pessoa que recebe as OS de uma área. Não precisa ter login."],
    ["Meta mensal", "Quantas inspeções de uma ficha devem ser feitas por mês."],
    ["Operador", "Usuário que vê e trabalha apenas com a própria área."],
    ["Supervisor", "Usuário que vê todas as áreas e administra os usuários."],
    ["Titular / Auxiliar", "Perfil de assinatura do usuário, definido pelo supervisor."],
], [45, 125])

doc.multiBuild(story)


def ancora(titulo):
    t = re.sub(r"[^\w\s-]", "", titulo.lower())
    return re.sub(r"\s", "-", t.strip())


hoje = date.today()
capitulos = [linha[3:].strip() for linha in md if linha.startswith("## ")]
cabecalho = [
    "# Manual de Utilização — Checklist Digital" + NL,
    "Inspeções, Ordens de Serviço e acompanhamento de metas.  ",
    f"Painel Industrial · versão do aplicativo **{VERSAO}** · edição de {MESES[hoje.month - 1]} de {hoje.year}" + NL,
    "> Este arquivo é gerado automaticamente por `docs/gerar_manual.py`, junto com o PDF. "
    "Para alterar o conteúdo, edite o script e rode `python docs/gerar_manual.py`." + NL,
    "**Para quem é este manual:** para todas as pessoas que usam o aplicativo no dia a dia: quem faz as inspeções, "
    "quem acompanha e corrige as Ordens de Serviço e quem administra os cadastros. Não é preciso nenhum "
    "conhecimento técnico para seguir as instruções." + NL,
    "**Como ler:** os nomes de botões e telas aparecem em negrito, exatamente como no aplicativo. Os quadros "
    "destacados trazem dicas; os marcados com ⚠️ trazem cuidados importantes. Se tiver pressa, comece pelo "
    "capítulo 2 (Visão geral) e vá direto à tarefa que precisa." + NL,
    "## Sumário" + NL,
    NL.join(f"- [{c}](#{ancora(c)})" for c in capitulos) + NL,
]
with open(OUT_MD, "w", encoding="utf-8", newline=NL) as f:
    f.write(NL.join(cabecalho + md))
print("OK", OUT_MD)
print("OK", OUT)
