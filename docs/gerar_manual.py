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
VERSAO = "v01.05.10-2026"  # mesma versão exibida no menu do app (src/app/app.component.html)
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


EMOJI = re.compile("[⌀-⏿☀-➿🀀-🫿]️? ?|️")


def sem_emoji(t):
    """A fonte Segoe UI do PDF não tem emojis: no PDF eles saem do texto (o Markdown os mantém)."""
    return EMOJI.sub("", t)


def P(t, s="body"):
    return Paragraph(sem_emoji(t), ss[s])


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
        story.append(Paragraph(sem_emoji(i), ss["bullet"], bulletText="•"))
    story.append(Spacer(1, 4))
    bloco([f"- {m(i)}" for i in items])


def steps(items):
    for n, i in enumerate(items, 1):
        story.append(Paragraph(sem_emoji(i), ss["step"], bulletText=f"{n}."))
    story.append(Spacer(1, 4))
    bloco([f"{n}. {m(i)}" for n, i in enumerate(items, 1)])


def box(title, text, kind="info"):
    fg, bg = {"info": (ACCENT, ACCENT_SOFT), "warn": (WARN, WARN_SOFT), "ok": (OK, OK_SOFT)}[kind]
    content = [Paragraph(f'<font name="Segoe-B" color="{fg.hexval()}">{title}</font>', ss["box"])]
    for t in (text if isinstance(text, list) else [text]):
        content.append(Paragraph(sem_emoji(t), ss["box"]))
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
        data.append([Paragraph(sem_emoji(c), ss["cell"]) for c in r])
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
    c.drawString(22 * mm, h - 76 * mm, "Inspeções, Ordens de Serviço, equipamentos e manutenção")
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
T("O Checklist Digital substitui as fichas de inspeção em papel e organiza a manutenção dos equipamentos. Com ele você:")
bullets([
    "cria as fichas de inspeção (os <i>checklists</i>) de cada setor, com as perguntas que precisam ser verificadas;",
    "responde as inspeções pelo computador, tablet ou celular, inclusive <b>sem internet</b>;",
    "faz o <b>pré-uso</b> de equipamentos lendo o <b>QR da etiqueta</b>, e o sistema bloqueia o equipamento quando um item crítico falha;",
    "abre uma <b>Ordem de Serviço (OS)</b> sempre que encontra algo fora do padrão, ou uma OS avulsa para uma quebra;",
    "avisa por e-mail o gestor responsável e acompanha prazo, andamento e fotos da correção;",
    "programa a <b>manutenção preventiva</b> dos equipamentos: as OS são abertas sozinhas na data certa;",
    "consulta no <b>Dashboard</b> o cumprimento das metas de inspeção e nos <b>Indicadores de Manutenção</b> o MTBF, o MTTR e a disponibilidade.",
])
T("Todas as informações ficam guardadas no servidor da empresa. Quando o aparelho está sem internet, as inspeções e as "
  "OS novas ficam guardadas nele e são enviadas sozinhas quando a conexão volta (capítulo 15).")

# ---------------------------------------------------------------- 2
H1("2. Visão geral: como tudo se encaixa")
T("O uso do aplicativo segue uma ordem natural. Os primeiros passos são feitos uma única vez (ou quando algo muda); "
  "os últimos fazem parte da rotina.")
table(["Etapa", "O que fazer", "Tela", "Quem costuma fazer"], [
    ["1", "Cadastrar os setores que usam o aplicativo e o prazo das OS de cada um.", "Setores", "Supervisor"],
    ["2", "Cadastrar as pessoas que vão usar o sistema, seus setores e o que cada uma pode fazer.", "Gerenciar Usuários", "Supervisor"],
    ["3", "Cadastrar os gestores de cada setor, que vão receber as OS.", "Gestores por Área", "Supervisor ou responsável do setor"],
    ["4", "Criar as fichas de inspeção, com perguntas e meta mensal.", "Cadastrar Checklist", "Responsável do setor"],
    ["5", "Cadastrar os equipamentos e imprimir as etiquetas com QR (se o setor usar pré-uso ou preventiva).", "Equipamentos", "Responsável do setor"],
    ["6", "Programar as manutenções preventivas dos equipamentos.", "Manutenção Preventiva", "Manutenção"],
    ["7", "Fazer as inspeções e abrir OS para os itens não conformes.", "Responder Checklist", "Inspetor / operador"],
    ["8", "Informar prazo, atualizar andamento e registrar fotos das correções.", "Solicitações de OS", "Gestor / responsável"],
    ["9", "Acompanhar as metas de inspeção e os indicadores de manutenção.", "Dashboard de Checklists e Indicadores de Manutenção", "Liderança"],
], [14, 78, 38, 40])
box("Dica", "Antes de fazer a primeira inspeção de um setor novo, confirme que existe pelo menos um "
    "<b>gestor ativo</b> cadastrado para esse setor. Sem ele não é possível abrir OS, e uma inspeção com item "
    "não conforme não pode ser finalizada.")

# ---------------------------------------------------------------- 3
H1("3. Antes de começar")
H2("3.1 O que você precisa")
bullets([
    "O aplicativo instalado no celular ou no computador (veja 3.3 e 3.4), ou o link do aplicativo fornecido pela empresa, para usar pelo navegador.",
    "Um <b>usuário</b> e uma <b>senha</b> criados por um supervisor do sistema.",
    "Conexão com a internet: Wi-Fi (da empresa, de casa ou outro) ou dados móveis (4G/5G). O aplicativo funciona dentro e fora da empresa.",
    "Para usar sem internet, entre no aplicativo <b>com internet</b> pelo menos uma vez no aparelho. Assim ele guarda as fichas e os cadastros necessários (capítulo 15).",
])
H2("3.2 Formas de usar o aplicativo")
T("O Checklist Digital tem as mesmas telas e os mesmos dados em qualquer forma de uso. Tudo o que é gravado em uma "
  "delas aparece nas outras, porque as informações ficam no servidor da empresa.")
table(["Forma de uso", "Arquivo de instalação", "Requisitos"], [
    ["<b>Celular ou tablet Android</b>", "Checklist-Digital-v01.05.10-2026.apk", "Android 7.0 ou mais recente. Câmera para ler o QR dos equipamentos e tirar fotos."],
    ["<b>Computador Windows</b>", "Checklist-Digital-Setup-1.5.10.exe", "Windows 10 ou 11 (64 bits) com internet."],
    ["<b>Navegador</b>", "Não precisa instalar.", "Link fornecido pela empresa (Chrome ou Edge recomendados)."],
], [45, 68, 57])
T("Os arquivos de instalação são distribuídos pela TI ou pelo responsável pelo sistema (por e-mail, pasta "
  "compartilhada, Drive ou mensagem). Instale apenas arquivos recebidos por esses canais oficiais.")
box("Não há versão para iPhone", "Por enquanto o aplicativo não está disponível para iPhone ou iPad. Nesses aparelhos, use o link no navegador.")

H2("3.3 Instalar no celular Android")
T("Como o aplicativo é da empresa e não está na Play Store, a instalação é feita pelo arquivo <b>.apk</b>. "
  "Na primeira vez, o Android pede uma autorização extra. Isso é normal.")
steps([
    "Abra no celular a mensagem, o e-mail ou a pasta onde está o arquivo <b>Checklist-Digital-v01.05.10-2026.apk</b> e toque nele para baixar.",
    "Quando o download terminar, toque em <b>Abrir</b> (ou abra o arquivo pelo app <b>Arquivos</b>, na pasta <b>Downloads</b>).",
    "Se aparecer o aviso <i>“Por segurança, seu telefone não tem permissão para instalar apps desconhecidos desta fonte”</i>, toque em <b>Configurações</b>, ligue a opção <b>Permitir desta fonte</b> e volte com a seta do celular.",
    "Toque em <b>Instalar</b>.",
    "Se o <b>Google Play Protect</b> mostrar um aviso de app desconhecido, toque em <b>Mais detalhes</b> e depois em <b>Instalar assim mesmo</b>. O aviso aparece porque o app não veio da Play Store.",
    "Ao final, toque em <b>Abrir</b>. O ícone <b>Checklist Digital</b> (emblema vermelho com a letra F) passa a aparecer na lista de aplicativos.",
    "Faça o login normalmente (capítulo 4).",
])
box("Dica", "Depois de instalar, você pode desligar de novo a opção <b>Permitir desta fonte</b> em Configurações. "
    "O aplicativo continua funcionando.")
box("Permissão da câmera", "Na primeira vez que você ler um QR ou tirar uma foto, o Android pergunta se o aplicativo pode usar a câmera. "
    "Toque em <b>Permitir</b>. Se tiver recusado, libere em <b>Configurações › Apps › Checklist Digital › Permissões</b>.")

H2("3.4 Instalar no computador Windows")
steps([
    "Copie o arquivo <b>Checklist-Digital-Setup-1.5.10.exe</b> para o computador (por exemplo, para a pasta <b>Downloads</b>) e dê dois cliques nele.",
    "Se aparecer a tela azul <i>“O Windows protegeu o computador”</i>, clique em <b>Mais informações</b> e depois em <b>Executar assim mesmo</b>. O aviso aparece porque o instalador é interno da empresa.",
    "Se o instalador perguntar para quem instalar, escolha <b>Somente para mim</b>. Assim não é preciso senha de administrador.",
    "Confirme a pasta de instalação (a sugerida pode ser mantida) e clique em <b>Instalar</b>.",
    "Clique em <b>Concluir</b>. O aplicativo abre em seguida, se a opção de executar estiver marcada.",
])
T("O instalador cria o atalho <b>Checklist Digital</b> na <b>Área de Trabalho</b> e no <b>Menu Iniciar</b>. O aplicativo "
  "abre em uma janela própria, com o nome <b>App Checklist</b> na barra de título e as mesmas telas do navegador. Para imprimir fichas e OS, use os botões de "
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
box("O que se perde ao desinstalar", [
    "Inspeções, OS, fotos, checklists e cadastros ficam no servidor e <b>não se perdem</b>. Você só precisará fazer login de novo.",
    "<b>Atenção:</b> inspeções e OS feitas sem internet que ainda não foram enviadas ficam só no aparelho e <b>são perdidas</b>. "
    "Antes de desinstalar ou limpar os dados do aplicativo, abra <b>Sincronização</b> e confirme que não há pendências.",
], "warn")

H2("3.6 Tipos de usuário: Operador e Supervisor")
T("Cada pessoa tem um <b>nível de acesso</b>, um <b>setor principal</b> e, se precisar, <b>outros setores em que atua</b> "
  "(por exemplo: Segurança do Trabalho, Manutenção, Oficina). Isso define o que ela enxerga no aplicativo:")
table(["Nível", "O que enxerga", "Observações"], [
    ["<b>Operador</b>", "Os checklists, inspeções, gestores, equipamentos e OS dos <b>seus setores</b> (o principal e os adicionais).",
     "Só pode cadastrar ou alterar informações dos seus setores."],
    ["<b>Supervisor</b>", "Também só os dados dos <b>seus setores</b> (o principal e os adicionais).",
     "É o único nível que pode gerenciar usuários e setores. O sistema sempre mantém pelo menos um supervisor ativo."],
], [30, 70, 70])
T("Somente o usuário <b>ADMIN</b> enxerga as informações de <b>todos os setores</b>.")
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
    "Toque em <b>ENTRAR NO SISTEMA</b>. O botão só fica disponível quando os dois campos estão preenchidos. "
    "Enquanto o aplicativo confere seus dados, o botão mostra <b>ENTRANDO...</b> e fica bloqueado.",
    "Aparece a mensagem <i>“Login realizado com sucesso!”</i> e o aplicativo abre a tela <b>Cadastrar Checklist</b>.",
])
box("Primeiro acesso do dia pode demorar",
    "Quando o sistema fica um tempo sem uso, o servidor “adormece” e leva até 1 minuto para voltar. "
    "Se o login demorar mais de 5 segundos, aparece o aviso <i>“Conectando ao servidor... O primeiro acesso depois de um "
    "tempo sem uso pode levar até 1 minuto. Não feche o aplicativo.”</i> Aguarde: o aplicativo tenta de novo sozinho "
    "e entra assim que o servidor responder. Não é preciso tocar no botão outra vez. "
    "Durante o expediente (segunda a sábado, das 6h às 19h) o servidor é mantido acordado e essa espera é rara.")
H3("Se não conseguir entrar")
table(["Mensagem", "O que significa e o que fazer"], [
    ["Usuário ou senha inválidos.", "Confira o que digitou. Se a conta foi desativada, ela também não entra: fale com um supervisor."],
    ["Erro de conexão com o servidor.", "O aplicativo não conseguiu falar com o servidor. Verifique sua conexão e tente de novo em alguns instantes. Se precisar trabalhar assim mesmo, veja abaixo."],
    ["O servidor não respondeu a tempo. Verifique a internet e tente novamente.", "O aplicativo esperou cerca de 1 minuto e meio sem resposta. Confira a internet do aparelho e toque em entrar de novo."],
], [60, 110])
H3("Entrar sem internet")
T("Se o aparelho estiver sem internet e alguém já tiver entrado nele antes, aparece o botão "
  "<b>Sem internet: continuar como NOME</b>. Ele abre a tela <b>Responder Checklist</b> com o último usuário que entrou "
  "nesse aparelho, para fazer inspeções e abrir OS que serão enviadas depois (capítulo 15). "
  "Use apenas se for você: tudo fica registrado com esse nome.")
H3("Esqueceu a senha?")
T("Toque em <b>Esqueceu a senha?</b>. O aplicativo mostrará a orientação <i>“Para redefinir sua senha, contate o setor de TI.”</i> "
  "Não existe troca automática de senha: um supervisor ou a TI define uma nova senha para você.")
box("Segurança", "Não compartilhe sua senha. Tudo o que é feito no aplicativo fica registrado com o nome de quem "
    "fez (inspeções, assinaturas, abertura e acompanhamento de OS, bloqueio e liberação de equipamentos). "
    "Em computadores compartilhados, feche o navegador ao terminar.", "warn")

# ---------------------------------------------------------------- 5
H1("5. Navegar pelo aplicativo")
T("Toque no botão de <b>menu</b> (três linhas, no canto superior esquerdo) para abrir o menu lateral <b>Painel Industrial</b>. "
  "Logo abaixo da versão aparece a situação da conexão: <b>🟢 Online</b> ou <b>📴 Sem internet</b>, e quantos registros "
  "ainda estão <b>a enviar</b>. O menu mostra as telas do sistema:")
table(["Item do menu", "Para que serve"], [
    ["<b>Responder Checklist</b>", "Fazer uma inspeção ou um pré-uso, abrir OS de itens não conformes e consultar o histórico."],
    ["<b>Cadastrar Checklist</b>", "Criar, pesquisar, alterar, imprimir e excluir fichas de inspeção."],
    ["<b>Gerenciar Usuários</b>", "Criar e manter as contas de acesso, setores e permissões (somente supervisores)."],
    ["<b>Setores</b>", "Cadastrar os setores, o título do PDF e o prazo das OS por criticidade."],
    ["<b>Gestores por Área</b>", "Cadastrar quem recebe as OS de cada setor."],
    ["<b>Equipamentos</b>", "Cadastrar equipamentos, imprimir etiquetas com QR, bloquear e liberar."],
    ["<b>Manutenção Preventiva</b>", "Programar as manutenções periódicas de cada equipamento."],
    ["<b>Solicitações de OS</b>", "Abrir OS avulsas e acompanhar prazos, andamento, fotos e histórico das OS."],
    ["<b>Sincronização</b>", "Ver e enviar o que foi feito sem internet. Um número ao lado indica pendências."],
    ["<b>Dashboard de Checklists</b>", "Ver as metas de inspeção do mês e a evolução dos últimos meses."],
    ["<b>Indicadores de Manutenção</b>", "Ver OS, MTTR, MTBF, disponibilidade e preventivas atrasadas."],
], [55, 115])
T("O menu mostra todas as telas para todos. Se você abrir uma tela para a qual não tem permissão, ela aparecerá vazia "
  "ou com uma mensagem de permissão, e os botões de adicionar, editar ou excluir não serão exibidos.")
T("No celular Android, o botão <b>voltar</b> fecha a janela ou o menu que estiver aberto e retorna à tela anterior. "
  "Nas telas abertas pelo menu, o primeiro toque mostra <i>“Toque em voltar novamente para sair do aplicativo.”</i>; "
  "tocar de novo em até 2 segundos fecha o aplicativo.")

# ---------------------------------------------------------------- 6
H1("6. Gerenciar usuários")
box("Quem pode usar esta tela", ["Somente usuários com nível <b>Supervisor</b> e com a permissão de gerenciar usuários. "
    "Para os demais, a lista não é carregada.", "O supervisor vê e gerencia só os usuários cujos setores "
    "(o principal e todos os adicionais) estejam entre os <b>seus setores</b>, e só pode atribuir esses setores. "
    "Quem atua em algum setor que não é dele não aparece na lista. Só o <b>ADMIN</b> gerencia os usuários de todos "
    "os setores, e só ele altera a própria conta ADMIN."])
H2("6.1 Entender a lista")
T("Cada linha mostra o nome, o login, o setor principal, o perfil de assinatura, o nível de acesso, os outros setores "
  "em que a pessoa atua (<i>Também atua em</i>), se ela pode assinar e a situação (<b>Ativo</b> em verde ou "
  "<b>Inativo</b> em cinza). Ao lado ficam os botões:")
bullets([
    "<b>Lápis</b>: editar o usuário;",
    "<b>Liga/desliga</b>: ativar ou inativar a conta (um usuário inativo não consegue entrar);",
    "<b>Lixeira</b> (vermelha): excluir o usuário.",
])
H2("6.2 Cadastrar um novo usuário")
steps([
    "Toque no botão <b>+</b> no canto superior direito.",
    "Preencha <b>Login</b> (o usuário que a pessoa vai digitar para entrar, por exemplo a matrícula) e <b>Nome</b>.",
    "Em <b>Setor</b>, escolha o setor principal da pessoa. A lista mostra os setores ativos da tela Setores (capítulo 7) em que você atua; para o ADMIN, todos.",
    "Se a pessoa também trabalha em outros setores, marque-os em <b>Outros setores em que atua (opcional)</b>. Ela passa a ver e registrar checklists, gestores e OS desses setores também.",
    "Escolha o <b>Perfil de assinatura</b>: <i>Titular</i> ou <i>Auxiliar</i>.",
    "Escolha o <b>Nível de acesso</b>: <i>Operador</i> ou <i>Supervisor</i> (administra usuários e setores). Nos dois casos a pessoa vê só os seus setores; para ela ver outro setor, inclua-o em <b>outros setores em que atua</b>.",
    "Digite a <b>Senha inicial</b>, com <b>no mínimo 12 caracteres</b>. Entregue-a à pessoa de forma segura.",
    "Ajuste as chaves <b>Pode assinar</b> e <b>Ativo</b>.",
    "Em <b>Acesso às telas</b>, marque as telas que a pessoa poderá usar (veja 6.3).",
    "Em <b>Permissões para editar e excluir</b>, marque, para cada cadastro (Checklist, Gestores por área, Usuários, Ordens de Serviço, Equipamentos e Planos preventivos), se ela pode <b>Editar</b> e/ou <b>Excluir</b>.",
    "Toque em <b>Cadastrar usuário</b>.",
])
H2("6.3 Permissões disponíveis")
table(["Permissão", "O que libera"], [
    ["Responder checklist", "Fazer inspeções e pré-usos, abrir OS a partir da inspeção e ver o histórico."],
    ["Cadastrar checklist", "Criar novas fichas de inspeção."],
    ["Gestores por área", "Ver e cadastrar gestores."],
    ["Ordens de Serviço", "Ver a tela de Solicitações de OS e abrir OS avulsas."],
    ["Gerenciar usuários", "Criar usuários (somente supervisores)."],
    ["Equipamentos (cadastrar e bloquear)", "Cadastrar equipamentos e bloquear um equipamento manualmente."],
    ["Liberar equipamento bloqueado", "Liberar para uso um equipamento bloqueado. Dê só a quem responde pela segurança do equipamento."],
    ["Manutenção preventiva (cadastrar planos)", "Criar planos de manutenção preventiva e gerar as OS na hora."],
    ["Indicadores de manutenção (MTBF/MTTR)", "Ver a tela Indicadores de Manutenção. É sempre só de consulta."],
    ["Visualizar Dashboard", "Ver o painel de metas. O Dashboard é sempre só de consulta."],
    ["Editar / Excluir (por cadastro)", "Alterar ou apagar checklists, gestores, usuários, OS, equipamentos ou planos preventivos. Por exemplo, sem “Editar” em Ordens de Serviço a pessoa só consegue consultar as OS, sem informar prazo, status ou fotos."],
], [55, 115])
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
H1("7. Setores")
T("Os <b>setores</b> são as áreas da empresa que usam o aplicativo (por exemplo: Segurança do Trabalho, Manutenção, "
  "Oficina, Obras). Checklists, usuários, gestores, equipamentos e OS são sempre ligados a um setor. Todos podem "
  "consultar a lista; <b>somente supervisores</b> cadastram e alteram setores.")
H2("7.1 Cadastrar um setor")
steps([
    "Abra <b>Setores</b> no menu e toque no botão <b>+</b> no canto superior direito.",
    "Preencha o <b>Nome do setor</b> (ex.: MANUTENÇÃO).",
    "Se quiser, preencha o <b>Título do relatório (PDF)</b> e o <b>Rótulo de quem preenche (PDF)</b>. Eles aparecem no PDF dos checklists do setor. Em branco, o aplicativo usa o texto padrão mostrado no campo.",
    "Em <b>Prazo da OS por criticidade (dias corridos)</b>, informe quantos dias o gestor tem para corrigir cada nível: <b>Baixa</b>, <b>Média</b>, <b>Alta</b> e <b>Crítica</b>. Os valores sugeridos são 15, 7, 3 e 1 dia.",
    "Deixe <b>Setor ativo</b> ligado e toque em <b>Salvar setor</b>.",
])
H2("7.2 Como o prazo por criticidade funciona")
T("Quando um item não conforme tem <b>criticidade</b> (definida no checklist ou escolhida ao abrir a OS), a OS já nasce "
  "com o prazo do setor. Exemplo: com <b>Alta = 3 dias</b>, uma OS aberta no dia 10 nasce com prazo para o dia 13. "
  "O gestor pode alterar o prazo depois. Sem criticidade, a OS nasce sem prazo e o gestor o informa.")
H2("7.3 Editar, inativar ou excluir")
bullets([
    "Toque no <b>lápis</b> para alterar. Ao <b>renomear</b> um setor, checklists, usuários, gestores, inspeções e OS do setor passam para o novo nome.",
    "Desligue <b>Setor ativo</b> para que ele não apareça em novos cadastros. Os registros existentes continuam.",
    "Toque na <b>lixeira</b> e confirme para excluir. Prefira inativar um setor que já tem registros.",
])

# ---------------------------------------------------------------- 8
H1("8. Gestores por área")
T("O <b>gestor por área</b> é a pessoa que recebe as Ordens de Serviço de um setor. Ele não precisa ter usuário no "
  "aplicativo: basta estar cadastrado com nome, setor, e-mail e WhatsApp.")
H2("8.1 Cadastrar um gestor")
steps([
    "Abra <b>Gestores por Área</b> no menu.",
    "Toque no botão <b>+</b> no canto superior direito.",
    "Preencha <b>Nome do gestor</b>, escolha o <b>Setor</b> na lista e preencha <b>E-mail</b> e <b>WhatsApp com DDD</b> (ex.: +55 11 99999-9999).",
    "Deixe <b>Cadastro ativo</b> ligado para que ele possa ser escolhido nas novas OS.",
    "Toque em <b>Salvar gestor</b>.",
])
box("Dica", "O setor é escolhido numa lista, a mesma usada nos checklists e equipamentos. Se o setor não aparecer, "
    "ele precisa ser cadastrado (ou reativado) na tela <b>Setores</b> por um supervisor.")
H2("8.2 Editar, inativar ou excluir")
bullets([
    "Toque no <b>lápis</b> para alterar os dados. Para tirar alguém das novas OS sem apagar o cadastro, desligue <b>Cadastro ativo</b>.",
    "Toque na <b>lixeira</b> e confirme para excluir. As OS já abertas para esse gestor continuam registradas.",
    "O e-mail da OS é enviado para o endereço cadastrado aqui: mantenha-o sempre atualizado.",
])

# ---------------------------------------------------------------- 9
H1("9. Cadastrar e manter checklists")
T("O <b>checklist</b> é a ficha de inspeção: um cabeçalho (código, descrição, revisão, setor, tipo e meta) e a lista de perguntas.")
H2("9.1 Criar um novo checklist")
steps([
    "Abra <b>Cadastrar Checklist</b>. O título da tela será <i>Criar Novo Formulário</i>.",
    "Preencha o <b>Código</b> (ex.: 000002). Ele identifica a ficha e <b>não pode ser alterado depois</b>.",
    "Preencha a <b>Descrição</b> (ex.: Checklist Diário) e a <b>Revisão</b> (ex.: 02-10-2026), que indica a versão da ficha.",
    "Escolha o <b>Setor responsável</b> na lista.",
    "Escolha o <b>Tipo de checklist</b>: <i>Inspeção / ronda</i> ou <i>Pré-uso de equipamento</i> (veja 9.3).",
    "Marque <b>Exigir assinatura do responsável ao finalizar</b> se a ficha precisar ser assinada na tela (veja 10.5).",
    "Informe a <b>Meta mensal de inspeções</b> (quantas vezes por mês a ficha deve ser preenchida). Use <b>0</b> se ainda não houver meta.",
    "Toque em <b>Adicionar Linha</b> para cada pergunta ou título de seção e preencha as linhas (veja 9.2).",
    "Toque em <b>SALVAR NOVO CHECKLIST</b>. A mensagem <i>“Checklist salvo no banco de dados com sucesso!”</i> confirma a gravação.",
])
H2("9.2 Montar as perguntas")
T("Cada linha tem um <b>ID</b> (o número do item, como 1 ou 1.1), a <b>Descrição ou Pergunta</b> e o <b>tipo de resposta</b>:")
table(["Tipo de resposta", "Como aparece na inspeção", "Quando usar"], [
    ["Apenas Título de Seção", "Um título destacado, sem campo para responder.", "Para separar grupos de perguntas (ex.: “1 – EXTINTORES”)."],
    ["Combobox (Status Seleção)", "Uma lista suspensa para escolher uma opção.", "Muitas opções ou pouco espaço na tela."],
    ["Radiobox (Opções Visíveis)", "Todas as opções visíveis, para tocar em uma.", "Poucas opções, como Conforme / Não Conforme."],
    ["Número", "Um campo para digitar um valor, com a faixa aceita.", "Medições: temperatura, pressão, quantidade."],
    ["Texto Livre", "Um campo para escrever.", "Respostas abertas e descrições."],
], [42, 64, 64])
bullets([
    "Para <b>Combobox</b> e <b>Radiobox</b>, escreva as opções separadas por vírgula. Exemplo: <i>Conforme,Não Conforme,Não se Aplica</i>.",
    "Logo abaixo aparece <b>Quais respostas indicam não conformidade e abrem OS?</b>. Marque as opções que representam um problema (ex.: <i>Não Conforme</i>, <i>Ruim</i>, <i>Vazando</i>). As opções <i>Não Conforme</i> e <i>NC</i> já vêm marcadas.",
    "Para <b>Número</b>, informe o <b>Mínimo</b>, o <b>Máximo</b> e a <b>Unidade</b> (ex.: PSI, °C), se houver. Um valor fora da faixa conta como não conforme e abre OS.",
    "Em <b>Criticidade se não conforme</b>, escolha Baixa, Média, Alta ou Crítica para que a OS já nasça com o prazo do setor (veja 7.2). Deixe <i>Não definida</i> para o gestor informar o prazo.",
    "Marque <b>Resposta Obrigatória?</b> quando o item não puder ficar em branco. Na inspeção ele aparece com um asterisco (*).",
    "Toda pergunta ganha automaticamente um campo de <b>Observação</b> na inspeção.",
    "Para apagar uma linha, toque em <b>Excluir</b> no canto da linha.",
])
H2("9.3 Checklist de pré-uso de equipamento")
T("O pré-uso é a verificação feita antes de usar um equipamento (empilhadeira, plataforma, veículo, máquina). "
  "Quando o <b>Tipo de checklist</b> é <i>Pré-uso de equipamento</i>:")
bullets([
    "cada pergunta ganha a opção <b>Item crítico: bloqueia o equipamento se não conforme</b>. Marque-a nos itens que impedem o uso com segurança (freio, cinto, vazamento);",
    "na inspeção, é obrigatório escolher o equipamento ou ler o QR da etiqueta;",
    "se um item crítico ficar não conforme, o equipamento é <b>bloqueado</b> automaticamente ao finalizar (veja 11.4).",
])
T("Para que o QR da etiqueta abra esta ficha, escolha-a no campo <b>Checklist aberto ao ler o QR</b> do cadastro do equipamento (capítulo 11).")
H2("9.4 Pesquisar e alterar um checklist")
steps([
    "Na tela <b>Cadastrar Checklist</b>, toque em <b>Pesquisar</b>.",
    "Digite parte do código, da descrição ou do setor. A lista mostra também a revisão e a meta de cada ficha.",
    "Toque no <b>lápis</b> da ficha desejada. O título muda para <i>Alterar Formulário Existente</i>.",
    "Faça as alterações. Lembre-se de atualizar a <b>Revisão</b> quando mudar as perguntas.",
    "Toque em <b>SALVAR ALTERAÇÕES NO CHECKLIST</b>.",
])
T("Para começar outra ficha do zero, toque em <b>Novo</b>. Para imprimir a ficha em branco, toque em <b>Imprimir</b> e, na "
  "janela do navegador, escolha a impressora ou <b>Salvar como PDF</b>.")
H2("9.5 Excluir um checklist")
T("Na janela de pesquisa, toque na <b>lixeira</b> e confirme. Só aparece para quem tem a permissão de excluir checklist.")
box("Atenção", "A exclusão é permanente. Antes de excluir, confirme com o responsável do setor que a ficha não será mais "
    "usada. Se a ficha só mudou, prefira alterá-la e atualizar a revisão.", "warn")

# ---------------------------------------------------------------- 10
H1("10. Responder uma inspeção")
H2("10.1 Escolher a ficha")
steps([
    "Abra <b>Responder Checklist</b> no menu.",
    "Toque no quadro <b>Selecione o Checklist</b> (<i>Tocar para pesquisar...</i>), digite o código ou o nome e toque na ficha desejada.",
    "Ou toque no ícone de <b>QR</b> (Ler QR do equipamento) e aponte a câmera para a etiqueta do equipamento: o aplicativo escolhe o equipamento e abre a ficha ligada a ele (veja 11.3).",
    "Confira no cabeçalho a descrição, o <b>Código</b> e a <b>Revisão</b> antes de começar.",
])
T("Nos checklists de <b>pré-uso</b>, aparece o campo <b>Equipamento *</b>: escolha o equipamento na lista ou leia o QR. "
  "Se o equipamento escolhido estiver bloqueado, aparece a faixa vermelha <b>⛔ BLOQUEADO — NÃO UTILIZAR</b>, com o motivo.")
H2("10.2 Preencher as respostas")
bullets([
    "Responda cada pergunta conforme o tipo: escolher na lista, tocar em uma opção, digitar um número ou escrever.",
    "Itens com <b>*</b> são obrigatórios. Se ficarem em branco, aparece <i>“Este campo é de preenchimento obrigatório.”</i>",
    "Nas medições com limite, a linha <b>Faixa aceita</b> mostra os valores permitidos. Um valor fora dela aparece com <b>— FORA DA FAIXA</b> e é tratado como não conforme.",
    "Use o campo <b>Observação</b> para justificar ou detalhar o que encontrou.",
    "A barra <b>Progresso da Inspeção</b>, no topo, mostra quanto da ficha já foi respondido.",
])
H2("10.3 Quando encontrar um problema (não conforme)")
T("Ao escolher uma resposta marcada como não conforme no cadastro (por exemplo <b>Não Conforme</b>), ou digitar uma "
  "medição fora da faixa, três coisas acontecem:")
steps([
    "A <b>Observação</b> daquele item passa a ser obrigatória.",
    "Abre-se automaticamente a janela <b>Gerar OS do item não conforme</b>, mostrando o checklist, o item e o setor.",
    "Você precisa gerar a OS desse item antes de finalizar a inspeção.",
])
T("Na janela da OS:")
steps([
    "Em <b>Gestor responsável</b>, escolha a pessoa. Aparecem apenas os gestores <b>ativos</b> do setor do checklist.",
    "Em <b>Irregularidade identificada</b>, descreva o problema: o que está errado e onde. Se você já tiver escrito uma observação, ela vem preenchida aqui.",
    "Em <b>Correção solicitada</b>, explique com clareza o que precisa ser feito.",
    "Confira a <b>Criticidade</b>. Ela vem do cadastro do item, mas pode ser trocada. Abaixo do campo aparece o prazo automático, por exemplo <i>“Prazo automático: 3 dia(s), até 13/12/2026.”</i>",
    "Se quiser, toque em <b>Tirar ou escolher foto</b> para anexar a <b>Foto da não conformidade</b>. Ela vira a foto de “antes” da OS.",
    "Toque em <b>Gerar OS automaticamente</b>. Aparece <i>“OS registrada. O envio do e-mail está na fila do servidor.”</i>",
    "No item, aparece a nota verde <b>OS OS-2026-00012 gerada para este item</b> (o número varia).",
])
T("Se fechar a janela sem gerar a OS, toque no botão <b>Completar dados da Ordem de Serviço</b> que aparece no item para abri-la novamente. "
  "Sem internet, a OS fica guardada no aparelho e recebe o número quando for enviada (capítulo 15).")
box("Não aparece nenhum gestor?", [
    "• Se a ficha não tiver setor, aparece: <i>“Defina a área responsável no cadastro deste checklist antes de solicitar uma OS.”</i>",
    "• Se não houver gestor ativo, aparece: <i>“Cadastre um gestor ativo para a área … antes de solicitar a OS.”</i>",
    "Peça a quem tem acesso que corrija o cadastro (capítulos 8 e 9) e tente novamente.",
], "warn")
H2("10.4 Campos finais da ficha")
bullets([
    "<b>OBSERVAÇÕES GERAIS</b>: escreva informações gerais que não pertencem a um item. Pode ficar em branco.",
    "<b>ORDENS DE SERVIÇO ABERTAS NESTA INSPEÇÃO</b>: é preenchido <b>automaticamente</b> com o item e o número de cada OS gerada nesta inspeção. Não é possível digitar nele.",
])
H2("10.5 Assinatura do responsável")
T("No fim da ficha fica o quadro <b>ASSINATURA DO RESPONSÁVEL</b>. Assine com o dedo (ou com o mouse, no computador) "
  "sobre a linha <i>Assine aqui</i>. Seu nome aparece embaixo. Para refazer, toque em <b>Limpar assinatura</b>.")
bullets([
    "Se o checklist tiver <b>Exigir assinatura</b> marcado, o quadro tem um <b>*</b> e a inspeção só é gravada assinada.",
    "Nos demais checklists, a assinatura é <b>(opcional)</b>.",
    "A assinatura sai no PDF da inspeção e, no histórico, a inspeção aparece com <b>✍️ Assinada</b>.",
])
H2("10.6 Finalizar")
T("Toque em <b>GRAVAR E FINALIZAR INSPEÇÃO</b>. Antes de gravar, o aplicativo confere:")
table(["Situação", "Mensagem exibida"], [
    ["Pré-uso sem equipamento", "<i>Checklist de pré-uso: escolha o equipamento ou leia o QR da etiqueta antes de gravar.</i>"],
    ["Item não conforme sem OS", "<i>Abra e confirme a OS do item … antes de finalizar a inspeção.</i> (a janela da OS se abre)"],
    ["Item obrigatório em branco", "<i>Por favor, preencha todos os campos obrigatórios marcados com (*)</i>"],
    ["Não conforme sem observação", "<i>A observação é obrigatória para o item … marcado como “Não Conforme”</i>"],
    ["Assinatura exigida e não feita", "<i>Este checklist exige a assinatura do responsável. Assine no quadro antes de gravar.</i>"],
], [55, 115])
T("Com tudo certo, aparece <i>“Inspeção gravada e finalizada com sucesso!”</i> e a ficha é limpa para a próxima inspeção. "
  "A inspeção fica registrada com a data, a hora e o seu nome como responsável.")
bullets([
    "No pré-uso aprovado, a mensagem é <i>“Pré-uso aprovado: TAG liberado para uso.”</i>",
    "Se um item crítico falhou, aparece o alerta vermelho <b>EQUIPAMENTO BLOQUEADO — NÃO UTILIZAR</b>, com os itens reprovados. Não use o equipamento até a liberação (veja 11.4).",
    "Sem internet, aparece <i>“Sem internet: a inspeção ficou guardada no aparelho e será enviada quando a conexão voltar.”</i> Se for um pré-uso com item crítico reprovado, aparece o alerta <b>NÃO UTILIZAR O EQUIPAMENTO</b>: o bloqueio é registrado no sistema assim que a inspeção for enviada.",
])
H2("10.7 Botões de ação da tela")
T("Logo abaixo do campo de seleção da ficha há uma fileira de ícones:")
table(["Ícone", "Nome", "O que faz"], [
    ["Duas folhas", "Clonar", "Cria uma cópia da ficha com um novo código (que você informa). A cópia recebe “(CÓPIA)” na descrição. O código não pode estar vazio nem já existir."],
    ["Lápis", "Editar", "Abre a ficha na tela Cadastrar Checklist para alterar as perguntas."],
    ["Lixeira", "Excluir", "Apaga a <b>ficha</b> (não a inspeção) depois de confirmação. É permanente."],
    ["Impressora", "Imprimir", "Gera a ficha em PDF para imprimir ou salvar."],
    ["Relógio", "Histórico", "Abre o Histórico de Inspeções (veja 10.8)."],
    ["QR", "Ler QR do equipamento", "Abre a câmera para ler a etiqueta do equipamento (veja 11.3)."],
], [28, 30, 112])
T("Os ícones <b>Clonar</b>, <b>Editar</b> e <b>Excluir</b> só aparecem para quem tem a permissão de cadastrar, editar ou "
  "excluir checklists, respectivamente.")
T("O botão <b>Limpar Ficha</b>, no cabeçalho, apaga todas as respostas, observações e a assinatura ainda não gravadas. "
  "Se a ficha já tiver algo preenchido, o aplicativo pergunta <i>“Limpar a ficha?”</i> antes; toque em <b>Limpar</b> "
  "para confirmar ou em <b>Cancelar</b> para manter o que foi feito. As OS já geradas na ficha não são apagadas: "
  "continuam abertas em <b>Solicitações de OS</b>.")
H2("10.8 Histórico de inspeções")
steps([
    "Toque no ícone de <b>relógio</b> (Histórico).",
    "Pesquise por código, nome do checklist, responsável ou data.",
    "Cada linha mostra data e hora, responsável, quantidade de respostas e, quando houver, o equipamento, a marca <b>✍️ Assinada</b> e a marca <b>📴 Feita sem internet</b> (com a data em que chegou ao servidor).",
    "Toque em <b>Imprimir</b> para gerar o PDF daquela inspeção, com as respostas, as observações, as OS abertas e a assinatura.",
    "Toque em <b>Carregar</b> para abrir aquela inspeção na tela, só para consulta. Se a ficha atual tiver respostas "
    "ainda não gravadas, o aplicativo pergunta antes <i>“Carregar esta inspeção?”</i>, porque elas serão substituídas.",
])
box("Inspeção carregada é somente leitura", "Depois de <b>Carregar</b>, aparece a faixa <i>“📄 Consultando a inspeção de …”</i>: "
    "os campos ficam bloqueados e, no lugar de <b>GRAVAR E FINALIZAR INSPEÇÃO</b>, aparece <b>NOVA INSPEÇÃO</b>. "
    "Inspeções finalizadas não são alteradas pelo aplicativo. Para registrar uma nova ronda, toque em <b>NOVA INSPEÇÃO</b> "
    "e responda com a situação atual. A assinatura da inspeção carregada aparece no PDF (botão <b>Imprimir</b> do histórico).")

# ---------------------------------------------------------------- 11
H1("11. Equipamentos e etiquetas com QR")
T("A tela <b>Equipamentos</b> guarda os equipamentos de cada setor. Cada um tem uma <b>TAG</b> (ex.: EMP-03), que vai no "
  "QR da etiqueta colada nele. Com isso é possível fazer o pré-uso lendo o QR, bloquear equipamentos com defeito, "
  "programar preventivas e medir MTBF, MTTR e disponibilidade.")
H2("11.1 Cadastrar um equipamento")
steps([
    "Abra <b>Equipamentos</b> no menu e toque no botão <b>+</b> (Novo equipamento).",
    "Preencha a <b>TAG (vai no QR da etiqueta)</b>, a <b>Descrição</b> e escolha o <b>Setor</b>.",
    "Se quiser, preencha <b>Local</b>, <b>Modelo / fabricante</b> e <b>Nº de série / patrimônio</b>.",
    "Em <b>Checklist aberto ao ler o QR</b>, escolha a ficha que deve abrir quando alguém ler a etiqueta. Para bloquear o equipamento quando um item crítico falhar, use um checklist de <b>pré-uso</b> (veja 9.3).",
    "Deixe <b>Ativo</b> ligado e toque em <b>Salvar equipamento</b>.",
])
H2("11.2 Imprimir as etiquetas")
bullets([
    "Para um equipamento, toque no ícone de <b>QR</b> da linha dele.",
    "Para vários, filtre a lista (pela busca ou pela aba) e toque na <b>impressora</b> no topo da tela: saem as etiquetas de todos os equipamentos da lista.",
    "O PDF abre para imprimir ou salvar. Cole a etiqueta em um local visível e protegido do equipamento.",
])
H2("11.3 Ler o QR")
T("O QR pode ser lido em <b>Responder Checklist</b> (abre a ficha do equipamento) ou em <b>Equipamentos</b> (mostra o "
  "equipamento). Toque no ícone de <b>QR</b> e aponte a câmera para a etiqueta. Se a câmera não funcionar ou a etiqueta "
  "estiver danificada, digite a TAG em <b>Ou digite a TAG do equipamento</b> e toque em <b>Confirmar TAG</b>.")
table(["Mensagem", "O que significa"], [
    ["Nenhum equipamento com a TAG “…” nos seus setores.", "A TAG não está cadastrada ou o equipamento é de um setor que você não acessa."],
    ["… não tem checklist ligado. Escolha o checklist manualmente.", "O equipamento foi escolhido, mas falta preencher o campo <b>Checklist aberto ao ler o QR</b> no cadastro dele."],
], [70, 100])
H2("11.4 Bloquear e liberar")
T("Um equipamento <b>bloqueado</b> aparece em vermelho com <b>BLOQUEADO — NÃO USAR</b> e o motivo. A aba "
  "<b>Bloqueados</b> mostra só esses equipamentos. O bloqueio acontece de duas formas:")
bullets([
    "<b>Automático</b>: um pré-uso foi finalizado com um item crítico não conforme. A OS desse item continua sendo aberta normalmente para a correção.",
    "<b>Manual</b>: em <b>Detalhes e histórico</b>, toque em <b>Bloquear</b> e escreva o motivo.",
])
T("Depois da correção, quem tem a permissão <b>Liberar equipamento bloqueado</b> abre <b>Detalhes e histórico</b>, toca em "
  "<b>Liberar para uso</b> e descreve o que foi corrigido (ex.: <i>PNEU TROCADO, OS-2026-00012</i>). Quem não tem a "
  "permissão vê o aviso de que somente esses usuários podem liberar.")
box("Segurança", "Um equipamento bloqueado <b>não deve ser usado</b>, mesmo que pareça estar bom. Libere somente depois "
    "que a correção for feita e conferida. Todo bloqueio e liberação fica no histórico, com data, hora e nome.", "warn")
H2("11.5 Detalhes e histórico")
T("O botão <b>Detalhes e histórico</b> mostra os dados do equipamento, a situação atual (<b>LIBERADO PARA USO</b> ou "
  "<b>BLOQUEADO — NÃO UTILIZAR</b>, com quem bloqueou e quando) e a lista de eventos: cadastro, inspeções, bloqueios "
  "e liberações. Use os ícones de <b>lápis</b> e <b>lixeira</b> da linha para alterar ou excluir o cadastro, conforme suas permissões.")

# ---------------------------------------------------------------- 12
H1("12. Acompanhar Ordens de Serviço")
T("Cada OS recebe um número único no formato <b>OS-ANO-SEQUÊNCIA</b> (ex.: OS-2026-00012). Ela nasce com status "
  "<b>Pendente</b> e é acompanhada na tela <b>Solicitações de OS</b>. Há três origens de OS:")
table(["Origem", "Como nasce"], [
    ["Checklist", "Item não conforme em uma inspeção (capítulo 10)."],
    ["Avulsa", "Aberta à mão nesta tela, para uma corretiva que não veio de checklist (veja 12.2)."],
    ["Preventiva", "Aberta sozinha pelo sistema a partir de um plano de manutenção preventiva (capítulo 13)."],
], [35, 135])
H2("12.1 Ler a tela")
T("No topo, quatro contadores resumem as OS: <b>Dentro do prazo</b>, <b>Próximas</b> (do vencimento), <b>Vencidas</b> e "
  "<b>Concluídas</b>. Abaixo, cada OS mostra o checklist e o item (ou o setor, nas OS avulsas e preventivas), a "
  "irregularidade, a correção solicitada, o gestor, o solicitante, a data de abertura e o prazo, além das etiquetas coloridas:")
bullets([
    "<b>Status</b>: Pendente, Em andamento ou Concluída;",
    "<b>Situação do prazo</b>: veja a tabela 12.4;",
    "<b>Criticidade</b>: Baixa, Média, Alta ou Crítica, quando definida;",
    "<b>E-mail</b>: PENDENTE (na fila), ENVIADA (entregue ao servidor de e-mail) ou FALHOU. Quando o envio "
    "falha, o motivo aparece logo abaixo das etiquetas (por exemplo, <i>“o servidor de e-mail não respondeu”</i>).",
])
T("Por isso, uma OS concluída mostra a etiqueta <b>Concluída</b> duas vezes: a primeira é o <b>status</b> e a segunda, "
  "a <b>situação do prazo</b>. Não é erro.")
H2("12.2 Abrir uma OS avulsa")
T("Use para corretivas que não vieram de um checklist, como a quebra de um equipamento na oficina. É preciso ter a "
  "permissão de <b>Ordens de Serviço</b>.")
steps([
    "Toque em <b>Nova OS</b>, no canto superior direito.",
    "Escolha o <b>Setor</b> e o <b>Gestor responsável</b>. Se não houver gestor ativo, aparece <i>“Nenhum gestor ativo neste setor. Cadastre em Gestores por Área.”</i>",
    "Se o problema for em um equipamento cadastrado, escolha-o em <b>Equipamento (opcional)</b>. Assim a OS conta nos indicadores do equipamento (capítulo 17).",
    "Preencha <b>Local / equipamento</b>, <b>Problema encontrado</b> e <b>Correção solicitada</b>.",
    "Escolha a <b>Criticidade</b> para que a OS já nasça com o prazo do setor.",
    "Se quiser, toque em <b>Foto do problema (opcional)</b>.",
    "Toque em <b>Abrir OS</b>. O gestor recebe o e-mail como nas demais OS. Sem internet, a OS fica guardada no aparelho e é enviada depois.",
])
H2("12.3 Atualizar uma OS")
steps([
    "Toque em <b>Editar / acompanhar</b> na OS desejada.",
    "Em <b>Prazo informado pelo gestor</b>, confira ou escolha a data combinada para a correção. O sistema registra quem informou.",
    "Ajuste a <b>Criticidade</b>, se necessário.",
    "Em <b>Status</b>, escolha <b>Pendente</b>, <b>Em andamento</b> ou <b>Concluída</b>.",
    "Em <b>Observação de acompanhamento</b>, registre o que foi feito ou combinado (opcional).",
    "Toque em <b>Salvar atualização</b>. Ao marcar <b>Concluída</b>, a data de conclusão é registrada e a janela se fecha.",
])
T("Cada alteração de prazo, status, criticidade, observação ou foto vira uma linha no <b>Histórico de acompanhamento</b>, "
  "com data, hora e nome de quem fez. O acompanhamento das OS precisa de internet.")
box("Somente consulta", "Quem não tem a permissão de editar OS vê o botão <b>Acompanhar</b>: consegue ler status, prazo, "
    "observações, fotos e histórico, mas não altera nada nem adiciona fotos.")
H2("12.4 Situação do prazo")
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
H2("12.5 Fotos de antes e depois")
steps([
    "Dentro de <b>Editar / acompanhar</b>, vá até <b>Registro fotográfico</b>.",
    "Toque em <b>Foto antes da correção</b> ou <b>Foto após a correção</b>. No celular, a câmera pode abrir direto.",
    "Tire ou escolha a foto. Ela é enviada ao servidor, aparece na tela e o fato é registrado no histórico.",
])
T("As fotos ficam guardadas no <b>servidor</b>: aparecem em qualquer aparelho e não se perdem se o aplicativo for "
  "desinstalado. O aplicativo reduz o tamanho da foto antes de enviar. A foto tirada ao abrir a OS (na inspeção ou na "
  "OS avulsa) já aparece como foto de “antes”. Fotos antigas, de versões anteriores do aplicativo, continuam aparecendo "
  "apenas no aparelho onde foram tiradas.")
H2("12.6 Imprimir, reenviar e-mail e excluir")
bullets([
    "<b>Imprimir OS</b>: gera o documento da OS para imprimir ou salvar em PDF.",
    "<b>Reenviar e-mail</b>: coloca o e-mail da OS de novo na fila para o gestor. Use quando a etiqueta mostrar "
    "FALHOU, ou quando o gestor disser que não recebeu. Se o e-mail já tinha sido enviado, o aplicativo pede "
    "confirmação antes. Depois, acompanhe a etiqueta <b>E-mail</b>: com a tela aberta, ela muda sozinha para "
    "ENVIADA em alguns segundos, sem precisar sair e voltar.",
    "<b>Lixeira</b> (só com permissão de excluir OS): apaga a OS depois de confirmação. As notificações ligadas a ela também são removidas.",
])

# ---------------------------------------------------------------- 13
H1("13. Manutenção preventiva")
T("A tela <b>Manutenção Preventiva</b> guarda os <b>planos</b> de manutenção periódica de cada equipamento (ex.: troca de "
  "óleo a cada 90 dias). O sistema abre a OS preventiva sozinho, alguns dias antes do vencimento, e manda o e-mail ao gestor.")
H2("13.1 Cadastrar um plano")
steps([
    "Toque no botão <b>+</b> no canto superior direito.",
    "Escolha o <b>Equipamento</b>. O equipamento precisa estar cadastrado (capítulo 11).",
    "Preencha o <b>Título</b> (ex.: TROCA DE ÓLEO E FILTROS) e as <b>Tarefas / instruções</b>, que vão na OS.",
    "Em <b>A cada (dias)</b>, informe o intervalo entre as manutenções.",
    "Em <b>Abrir OS com (dias) de antecedência</b>, informe quantos dias antes do vencimento a OS deve ser aberta.",
    "Em <b>Próxima execução</b>, escolha a data da próxima manutenção.",
    "Em <b>Gestor que recebe a OS</b>, escolha a pessoa ou deixe <i>Primeiro gestor ativo do setor</i>.",
    "Escolha a <b>Criticidade</b>, se quiser, e deixe <b>Plano ativo</b> ligado.",
    "Toque em <b>Salvar plano</b>.",
])
H2("13.2 Como as OS preventivas são abertas")
bullets([
    "A cada hora, o sistema verifica os planos. Quando faltam os dias de antecedência (ou menos) para a <b>próxima execução</b>, ele abre a OS preventiva, com prazo igual à data de vencimento.",
    "Cada plano tem no máximo <b>uma OS preventiva aberta</b> por vez.",
    "Ao <b>concluir</b> a OS, a próxima execução passa a contar <b>da data da conclusão</b>. Exemplo: plano a cada 30 dias, OS concluída em 10/12 → próxima execução em 09/01.",
    "Para abrir na hora as OS dos planos que já estão na antecedência, toque em <b>Gerar OS</b> no topo da tela.",
])
H2("13.3 Acompanhar os planos")
T("No topo, três contadores mostram os planos ativos: <b>⛔ Vencidos</b>, <b>⚠️ Na antecedência</b> e <b>✅ Em dia</b>. "
  "Use a busca (plano, TAG ou setor) e as abas <b>Ativos</b>, <b>Atenção</b> e <b>Inativos</b>. Cada plano mostra o "
  "intervalo, a próxima e a última execução, a situação e, se houver, a etiqueta <b>OS … aberta</b>.")
box("Plano com aviso vermelho", "Se aparecer <i>“⚠️ Sem gestor ativo no setor … para receber a OS.”</i>, a OS não foi aberta. "
    "Cadastre ou reative um gestor do setor (capítulo 8). O sistema tenta de novo na próxima verificação.", "warn")

# ---------------------------------------------------------------- 14
H1("14. Como funcionam os avisos por e-mail")
T("Quando uma OS é gerada, o próprio servidor envia um e-mail ao gestor escolhido, com o assunto "
  "<b>“Nova Ordem de Serviço OS-… – SETOR”</b>. A mensagem traz o número da OS, o checklist e o item (ou o equipamento "
  "e o plano, nas preventivas), o setor, a irregularidade, a correção solicitada, quem abriu e a data de abertura.")
bullets([
    "O envio acontece em segundo plano. Por isso a OS aparece primeiro com <b>E-mail PENDENTE</b>.",
    "Se o envio falhar, o servidor tenta de novo sozinho, com intervalos cada vez maiores, até <b>5 tentativas</b>. Depois disso, a etiqueta fica <b>FALHOU</b>.",
    "Você pode pedir uma nova tentativa a qualquer momento pelo botão de <b>reenvio</b> (avião de papel).",
    "<b>ENVIADA</b> significa que o servidor de e-mail aceitou a mensagem. Não é uma confirmação de leitura.",
    "OS feitas sem internet só geram o e-mail quando chegam ao servidor.",
])
box("WhatsApp", "O número de WhatsApp do gestor aparece na OS para facilitar o contato, mas o aplicativo "
    "<b>não envia mensagens por WhatsApp</b>. Se a OS for urgente, avise o gestor também pelo canal combinado na empresa.")

# ---------------------------------------------------------------- 15
H1("15. Usar sem internet e sincronização")
T("Em locais sem sinal, o aplicativo continua funcionando para o trabalho de campo. O que é feito sem internet fica "
  "guardado no aparelho e é enviado ao servidor quando a conexão volta.")
H2("15.1 O que funciona sem internet")
table(["Funciona", "Precisa de internet"], [
    ["Entrar com o último usuário do aparelho (capítulo 4).", "Primeiro login no aparelho."],
    ["Responder inspeções e pré-usos, com assinatura.", "Cadastros (usuários, setores, gestores, checklists, equipamentos e planos)."],
    ["Abrir OS de item não conforme e OS avulsa, com foto.", "Acompanhar OS (prazo, status, fotos de antes e depois)."],
    ["Consultar as fichas, equipamentos e gestores já carregados no aparelho.", "Histórico de inspeções, Dashboard e Indicadores."],
], [85, 85])
box("Prepare o aparelho", "O aplicativo só tem sem internet o que já carregou com internet. Antes de ir a um local "
    "sem sinal, abra <b>Responder Checklist</b> com internet para atualizar as fichas, os equipamentos e os gestores.")
H2("15.2 Como saber se há algo a enviar")
bullets([
    "No menu, abaixo da versão: <b>🟢 Online</b> ou <b>📴 Sem internet</b> e quantos registros estão <b>a enviar</b>.",
    "Em <b>Responder Checklist</b>, a faixa <i>“📴 Sem internet — as inspeções e OS ficam guardadas no aparelho.”</i> ou <i>“⏳ … pendência(s) aguardando envio.”</i>",
    "No item <b>Sincronização</b> do menu, um número mostra as pendências.",
])
H2("15.3 Tela Sincronização")
T("A tela mostra se há internet, quantos registros estão <b>aguardando envio</b> e a lista de pendências (inspeções, OS "
  "e fotos), com a data em que foram gravadas.")
bullets([
    "O envio é <b>automático</b> quando a internet volta e a cada minuto enquanto houver pendências. Para enviar na hora, toque em <b>Sincronizar agora</b>.",
    "Quando tudo foi enviado, aparece <i>“Tudo enviado. Nenhuma pendência neste aparelho.”</i>",
    "Se o servidor <b>recusar</b> um registro, ele aparece com <b>Recusada</b> e o motivo. Corrija o problema (por exemplo, um gestor inativado) e toque em <b>Tentar de novo</b>, ou em <b>Descartar</b> para apagá-lo do aparelho.",
    "Se aparecer <i>“Sessão expirada: entre de novo no app para enviar as pendências.”</i>, entre de novo com o <b>mesmo usuário</b>. Nada é perdido.",
])
T("A inspeção enviada depois guarda a data e a hora em que foi feita, e não a do envio. No histórico ela aparece com "
  "<b>📴 Feita sem internet</b>. A OS só recebe o número (OS-ANO-SEQUÊNCIA) quando chega ao servidor.")
box("Não perca o que está no aparelho", "Até serem enviadas, as pendências existem <b>só neste aparelho</b>. Não desinstale "
    "o aplicativo, não limpe os dados dele e não troque de aparelho antes de a tela Sincronização mostrar que tudo foi enviado.", "warn")

# ---------------------------------------------------------------- 16
H1("16. Dashboard de checklists")
T("O Dashboard mostra se as inspeções estão sendo feitas na quantidade prevista. Ele é somente de consulta. "
  "Operadores e supervisores veem os números dos seus setores (o principal e os adicionais); "
  "somente o ADMIN vê todos os setores.")
H2("16.1 Escolher o mês")
T("Use as <b>setas</b> ao lado do nome do mês ou o campo <b>Período</b> para escolher outro mês.")
H2("16.2 Os quatro números principais")
table(["Indicador", "O que mostra"], [
    ["Previstas", "Soma das metas mensais de todos os checklists com meta."],
    ["Realizadas", "Inspeções finalizadas no mês (e quantas delas são de checklists com meta)."],
    ["Cumprimento", "Realizadas ÷ previstas, em porcentagem."],
    ["Pendências", "Quantas inspeções ainda faltam para atingir as metas do mês."],
], [40, 130])
H2("16.3 Detalhes")
bullets([
    "<b>Resultado por checklist</b>: previstas, realizadas, cumprimento (verde quando chega a 100%) e pendências de cada ficha.",
    "<b>Resultado por responsável</b>: quantas inspeções cada pessoa fez e a participação no total.",
    "<b>Resultado por período</b>: gráfico dos últimos 6 meses, comparando as realizadas com a meta.",
    "<b>Metas não definidas</b>: fichas com meta 0. Elas contam como realizadas, mas não entram no cumprimento nem nas pendências.",
])
box("Dica", "Para que uma ficha entre no cálculo de cumprimento, informe a <b>Meta mensal de inspeções</b> no cadastro do checklist. "
    "A meta atual é usada também para os meses anteriores do gráfico.")

# ---------------------------------------------------------------- 17
H1("17. Indicadores de manutenção")
T("A tela <b>Indicadores de Manutenção</b> é o painel de acompanhamento da manutenção. Ela reúne os números das OS e "
  "dos equipamentos para responder a perguntas como: <i>as OS estão sendo concluídas no prazo?</i>, <i>qual equipamento "
  "quebra mais e demora mais para consertar?</i> e <i>as preventivas estão em dia?</i>")
T("É somente de consulta e exige a permissão <b>Indicadores de manutenção (MTBF/MTTR)</b>. Cada pessoa vê apenas os "
  "números dos <b>seus setores</b>; só o <b>ADMIN</b> vê todos.")
H2("17.1 Filtros")
bullets([
    "Use as <b>setas</b> para escolher o mês final.",
    "Escolha o período: <b>Mês</b>, <b>3 meses</b>, <b>6 meses</b> ou <b>12 meses</b>, terminando no mês escolhido.",
    "Em <b>Setor</b>, escolha um setor ou <i>Todos os meus setores</i>.",
])
H2("17.2 Os números principais")
table(["Indicador", "O que mostra"], [
    ["Abertas", "OS abertas no período, separadas em corretivas e preventivas."],
    ["Concluídas", "OS concluídas no período e a porcentagem concluída dentro do prazo."],
    ["Em aberto hoje", "Todas as OS ainda não concluídas, de qualquer data (não depende do período escolhido), e quantas estão atrasadas."],
    ["Preventivas no prazo", "Das preventivas que venceram no período, quantas foram feitas até o vencimento."],
    ["MTTR", "Tempo médio de reparo: da abertura à conclusão das OS corretivas concluídas no período. Quanto menor, melhor."],
    ["MTBF", "Tempo médio entre falhas: horas disponíveis ÷ número de falhas. Quanto maior, melhor."],
    ["Disponibilidade", "Porcentagem do tempo em que os equipamentos não estiveram bloqueados."],
    ["Bloqueados agora", "Equipamentos bloqueados aguardando liberação."],
], [45, 125])
T("Para estes indicadores, <b>falha</b> é uma OS corretiva (de checklist ou avulsa) aberta para um equipamento cadastrado. "
  "OS sem equipamento entram nos totais de OS, mas não nos números de equipamento. Por isso, escolha o equipamento "
  "ao abrir uma OS avulsa sempre que possível.")
H2("17.3 Gráficos e tabelas")
bullets([
    "<b>OS abertas e concluídas · 6 meses</b>: toque em um mês para ver os números e o MTTR. O botão <b>Ver tabela</b> mostra os mesmos dados em tabela.",
    "<b>OS em aberto por criticidade</b>: quantas OS abertas há em cada nível.",
    "<b>Preventivas que pedem atenção</b>: planos vencidos ou na antecedência, com o vencimento e a OS.",
    "<b>Por equipamento</b>: falhas, MTTR, MTBF e disponibilidade de cada equipamento, começando pelo de menor disponibilidade.",
    "<b>Por setor</b>: aparece quando o filtro inclui mais de um setor.",
])
H2("17.4 Como interpretar")
bullets([
    "<b>Traço (—) no lugar do número</b>: não há dados para calcular. Aparece no MTTR e no MTBF quando nenhuma OS corretiva "
    "ligada a equipamento foi aberta ou concluída no período; em <i>dentro do prazo</i> quando as OS concluídas não tinham prazo; "
    "e em <i>Preventivas no prazo</i> quando nenhuma preventiva venceu no período.",
    "<b>Abertas</b> com 0 e <b>Em aberto hoje</b> com um número maior não é erro: nenhuma OS foi aberta no período escolhido, "
    "mas OS de meses anteriores continuam pendentes.",
    "<b>Sem criticidade</b>: OS em aberto sem criticidade preenchida. Enquanto forem muitas, o painel de criticidade não ajuda a "
    "priorizar; informe a criticidade em <b>Editar / acompanhar</b>.",
    "<b>Gráfico de 6 meses</b>: se as barras de abertas ficam sempre acima das de concluídas, as OS pendentes estão se acumulando.",
    "<b>Disponibilidade</b> baixa indica equipamento muito tempo bloqueado; <b>MTTR</b> alto, consertos demorados; <b>MTBF</b> "
    "baixo, falhas frequentes. Use a lista <b>Por equipamento</b> para ver quais puxam esses números.",
])
box("Para o painel mostrar números úteis", [
    "Escolha o <b>equipamento</b> ao abrir uma OS avulsa (a OS do pré-uso já sai ligada a ele).",
    "Informe o <b>prazo</b> e a <b>criticidade</b> das OS.",
    "Cadastre os <b>planos preventivos</b> dos equipamentos (capítulo 13).",
], "ok")

# ---------------------------------------------------------------- 18
H1("18. Problemas comuns")
table(["O que aconteceu", "O que fazer"], [
    ["Não consigo entrar.", "Confira usuário e senha. Se a conta estiver inativa ou você esqueceu a senha, procure um supervisor ou a TI."],
    ["“Erro de conexão com o servidor.” no celular ou no computador.", "Confira se o aparelho está com internet (abra qualquer site). Se estiver, tente de novo em alguns instantes. Para trabalhar assim mesmo, use <b>Sem internet: continuar como …</b> (capítulo 4)."],
    ["O primeiro acesso demora e aparece “Conectando ao servidor...”.", "Quando o sistema fica um tempo sem uso, o servidor “adormece” e leva até 1 minuto para voltar. Não feche o aplicativo nem toque de novo no botão: ele tenta sozinho e entra assim que o servidor responder. Depois disso ele responde normalmente."],
    ["“O servidor não respondeu a tempo.”", "O servidor não respondeu em cerca de 1 minuto e meio. Confira a internet do aparelho e tente entrar de novo. Para trabalhar assim mesmo, use <b>Sem internet: continuar como …</b> (capítulo 4)."],
    ["O celular não deixa instalar o .apk.", "Autorize a instalação de apps desta fonte (passo 3 de 3.3). Se o Play Protect bloquear, use <b>Mais detalhes › Instalar assim mesmo</b>."],
    ["“App não instalado” ao atualizar no celular.", "Primeiro confira em <b>Sincronização</b> que não há pendências. Depois desinstale a versão anterior e instale o novo .apk."],
    ["O Windows bloqueou o instalador.", "Na tela “O Windows protegeu o computador”, clique em <b>Mais informações › Executar assim mesmo</b>. Se o antivírus da empresa bloquear, procure a TI."],
    ["A câmera não abre para ler o QR.", "Permita o uso da câmera (3.3). Se não der, digite a TAG em <b>Ou digite a TAG do equipamento</b>."],
    ["O QR não encontra o equipamento.", "Confira se a TAG está cadastrada e se o equipamento é de um setor seu. Se a etiqueta estiver danificada, imprima outra (11.2)."],
    ["O setor não aparece na lista.", "Ele está inativo ou não foi cadastrado. Peça a um supervisor para verificar a tela Setores."],
    ["A tela está vazia ou carregando sem parar.", "Verifique a conexão e atualize a página uma vez. Se continuar, anote a mensagem e avise o suporte."],
    ["Não encontro um checklist.", "Operadores só veem fichas dos seus setores. Confirme o código e o setor, ou peça a um supervisor para verificar. Sem internet, só aparecem as fichas já carregadas no aparelho."],
    ["Não aparecem os botões de editar ou excluir.", "Sua conta não tem essa permissão. Peça a um supervisor para revisar."],
    ["“Usuário sem permissão para esta operação.”", "A ação exige uma permissão que você não tem. Fale com um supervisor."],
    ["“Sem permissão para … de outra área.”", "Operadores só cadastram e alteram informações dos seus setores."],
    ["Não consigo abrir a OS.", "Confira se a ficha tem setor e se há gestor ativo nesse setor."],
    ["Não consigo finalizar a inspeção.", "Leia a mensagem: falta o equipamento, uma resposta obrigatória, uma observação de item não conforme, uma OS ou a assinatura."],
    ["O equipamento ficou bloqueado.", "Não use o equipamento. Corrija pela OS aberta e peça a liberação a quem tem a permissão (11.4)."],
    ["Uma pendência aparece como “Recusada” na Sincronização.", "Leia o motivo, corrija (por exemplo, reative o gestor) e toque em <b>Tentar de novo</b>. Se o registro não for mais necessário, toque em <b>Descartar</b>."],
    ["“Erro ao salvar inspeção no banco de dados.”", "Verifique a conexão e tente novamente. Não use “Carregar” do histórico para regravar uma inspeção já finalizada."],
    ["O e-mail da OS está FALHOU.", "Confira o e-mail do gestor, use o botão de reenvio e avise o gestor por outro canal. Se persistir, avise a TI."],
    ["A OS preventiva não foi aberta.", "Veja se o plano está ativo e se há aviso vermelho de gestor. Toque em <b>Gerar OS</b> para tentar na hora."],
    ["“A senha deve ter ao menos 12 caracteres.”", "Ao criar um usuário, use uma senha com 12 caracteres ou mais."],
    ["“Não é possível remover o último supervisor ativo.”", "Antes, promova outra pessoa a supervisor."],
], [62, 108])
T("Ao pedir ajuda, informe a tela, o que estava tentando fazer, o horário aproximado e a mensagem exibida. "
  "<b>Nunca envie sua senha</b> a ninguém, nem ao suporte.")

# ---------------------------------------------------------------- 19
H1("19. Boas práticas")
bullets([
    "Confira o código e a revisão da ficha antes de iniciar a inspeção.",
    "Responda com base no que você viu na hora, não em inspeções anteriores.",
    "Escreva irregularidades e correções de forma objetiva: o quê, onde e o que deve ser feito. Uma foto ajuda o gestor.",
    "Escolha o gestor certo antes de gerar a OS: o e-mail sai automaticamente.",
    "Defina a criticidade dos itens no cadastro do checklist para que as OS já nasçam com prazo.",
    "Peça ao gestor um prazo e registre-o na OS; atualize o status conforme o andamento real.",
    "Faça o pré-uso antes de cada turno e nunca use um equipamento bloqueado.",
    "Ao abrir uma OS avulsa de equipamento, escolha o equipamento: isso alimenta o MTBF e o MTTR.",
    "Mantenha atualizados os e-mails dos gestores e os setores ativos.",
    "Depois de trabalhar sem internet, confira na tela Sincronização que tudo foi enviado.",
    "Prefira inativar a excluir usuários, gestores, setores e equipamentos.",
    "Se uma gravação der erro, confira se o registro foi criado antes de repetir, para não duplicar OS.",
])

# ---------------------------------------------------------------- 20
H1("20. Glossário")
table(["Termo", "Significado"], [
    ["Checklist / ficha", "Formulário de inspeção com perguntas, criado em Cadastrar Checklist."],
    ["Inspeção / ronda", "Uma vez em que a ficha foi preenchida e finalizada."],
    ["Pré-uso", "Checklist feito antes de usar um equipamento. Pode bloquear o equipamento."],
    ["Revisão", "Versão da ficha. Mude-a sempre que alterar as perguntas."],
    ["Setor", "Área da empresa que usa o aplicativo. Define o que cada pessoa vê e o prazo das OS."],
    ["Não conforme (NC)", "Resposta que indica um problema. Exige observação e OS."],
    ["Item crítico", "Item do pré-uso que bloqueia o equipamento quando fica não conforme."],
    ["Criticidade", "Gravidade do problema (Baixa, Média, Alta ou Crítica). Define o prazo da OS."],
    ["OS (Ordem de Serviço)", "Pedido de correção enviado ao gestor do setor. Pode vir de checklist, ser avulsa ou preventiva."],
    ["OS avulsa", "OS aberta à mão, sem checklist, para uma corretiva."],
    ["Plano preventivo", "Manutenção periódica de um equipamento, que abre OS sozinha."],
    ["TAG", "Código do equipamento (ex.: EMP-03), gravado no QR da etiqueta."],
    ["Bloqueio", "Situação de um equipamento que não pode ser usado até ser liberado."],
    ["MTTR", "Tempo médio de reparo: da abertura à conclusão das OS corretivas."],
    ["MTBF", "Tempo médio entre falhas de um equipamento."],
    ["Disponibilidade", "Porcentagem do tempo em que o equipamento não esteve bloqueado."],
    ["Pendência / sincronização", "Registro feito sem internet que aguarda envio; sincronizar é enviá-lo ao servidor."],
    ["Gestor por área", "Pessoa que recebe as OS de um setor. Não precisa ter login."],
    ["Meta mensal", "Quantas inspeções de uma ficha devem ser feitas por mês."],
    ["Operador", "Usuário que vê e trabalha apenas com os seus setores."],
    ["Supervisor", "Usuário que administra usuários e setores. Vê só os seus setores, como o operador."],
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
    "Inspeções, Ordens de Serviço, equipamentos e manutenção.  ",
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
