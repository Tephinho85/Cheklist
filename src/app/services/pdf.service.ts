import { Injectable } from '@angular/core';
import * as pdfMake from 'pdfmake/build/pdfmake';
import * as pdfFonts from 'pdfmake/build/vfs_fonts';
import { Checklist, ItemChecklist } from '../models/checklist.model';
import { Equipamento } from '../models/equipamento.model';
import { ROTULO_RESPONSAVEL_PADRAO, TITULO_RELATORIO_PADRAO } from '../models/setor.model';
import { classificarResposta, opcaoNaoSeAplica, opcoesNaoConformesPadrao } from '../utils/conformidade';

const pdfMakeInstance: any = (pdfMake as any).default || pdfMake;
const pdfFontsInstance: any = (pdfFonts as any).default || pdfFonts;

if (pdfFontsInstance && pdfFontsInstance.pdfMake) {
  pdfMakeInstance.vfs = pdfFontsInstance.pdfMake.vfs;
} else if (pdfFontsInstance) {
  pdfMakeInstance.vfs = pdfFontsInstance.vfs;
}

export interface RespostaRelatorio {
  valor: unknown;
  observacao?: string | null;
}

/** Dados do cabeçalho e das respostas do PDF. Todos opcionais: sem eles sai a ficha em branco. */
export interface DadosRelatorioChecklist {
  tituloRelatorio?: string;
  rotuloResponsavel?: string;
  responsavel?: string;
  /** Assinatura desenhada do responsável (PNG em data URL). */
  assinatura?: string | null;
  /** Data e hora da assinatura já formatadas (ex.: 16/12/2026 14:32). */
  assinadaEm?: string;
  matricula?: string;
  setor?: string;
  /** Equipamento inspecionado (ex.: "EMP-03 · EMPILHADEIRA ELÉTRICA"). */
  equipamento?: string;
  data?: string;
  observacoes?: string;
  ordensServico?: string;
  respostas?: Record<string, RespostaRelatorio>;
}

@Injectable({
  providedIn: 'root'
})
export class PdfService {

  gerarChecklistPdf(checklistData: Checklist, dados: DadosRelatorioChecklist = {}) {
    if (!checklistData) {
      console.error('Checklist está nulo ou indefinido.');
      return;
    }

    try {
      pdfMakeInstance.createPdf(this.montarDocumento(checklistData, dados)).open();
    } catch (error) {
      console.error('Erro ao gerar o PDF:', error);
    }
  }

  montarDocumento(checklistData: Checklist, dados: DadosRelatorioChecklist = {}): any {
    const titulo = dados.tituloRelatorio || TITULO_RELATORIO_PADRAO;
    const rotuloResponsavel = dados.rotuloResponsavel || ROTULO_RESPONSAVEL_PADRAO;
    const setor = dados.setor || checklistData.setor || '';

    return {
      pageSize: 'A4',
      pageMargins: [20, 20, 20, 20],
      content: [
        {
          table: {
            widths: ['*', 80],
            body: [
              [
                { text: `${titulo}: ${checklistData.descricao || ''}`, style: 'headerTitle', alignment: 'center' },
                { text: `Nº: ${checklistData.codigo || ''}\nRevisão: ${checklistData.revisao || '01'}`, style: 'subText', alignment: 'right' }
              ]
            ]
          },
          layout: 'box'
        },
        { text: '\n' },
        {
          table: {
            widths: ['*', 120, '*'],
            body: [
              [
                { text: `${rotuloResponsavel}: ${dados.responsavel || ''}`, style: 'infoField' },
                { text: `MAT.: ${dados.matricula || ''}`, style: 'infoField' },
                { text: `DATA DO PREENCHIMENTO: ${dados.data || new Date().toLocaleDateString('pt-BR')}`, style: 'infoField' }
              ],
              [
                { text: `SETOR: ${setor}`, style: 'infoField' },
                { text: 'RESPONSÁVEL PELO SETOR:', style: 'infoField', colSpan: 2 },
                {}
              ],
              ...(dados.equipamento
                ? [[{ text: `EQUIPAMENTO: ${dados.equipamento}`, style: 'infoField', colSpan: 3 }, {}, {}]]
                : [])
            ]
          },
          layout: 'box'
        },
        { text: '\n' },
        ...this.construirTabelasItens(checklistData.itens, dados.respostas || {}),
        { text: 'OBSERVAÇÕES GERAIS', style: 'sectionHeader' },
        {
          table: {
            widths: ['*'],
            body: [[{ text: dados.observacoes || '\n\n\n' }]]
          }
        },
        { text: '\n' },
        { text: 'ORDENS DE SERVIÇO ABERTAS NESTA INSPEÇÃO (ITEM E NÚMERO DA OS)', style: 'sectionHeader' },
        {
          table: {
            widths: ['*'],
            body: [[{ text: dados.ordensServico || '\n\n\n' }]]
          }
        },
        { text: '\n\n' },
        {
          table: {
            widths: ['*', '*'],
            body: [
              [
                this.celulaAssinatura(rotuloResponsavel, dados),
                { text: 'RESPONSÁVEL PELO SETOR:\nMAT.:\n\nASSINATURA:', style: 'infoField' }
              ]
            ]
          },
          layout: 'box'
        }
      ],
      styles: {
        headerTitle: { fontSize: 11, bold: true },
        subText: { fontSize: 8 },
        infoField: { fontSize: 8, bold: true },
        sectionHeader: { fontSize: 9, bold: true, margin: [0, 4, 0, 2] },
        tableHeader: { fontSize: 8, bold: true, alignment: 'center', fillColor: '#f0f0f0' },
        tableBody: { fontSize: 8 }
      }
    };
  }

  /** Etiquetas com QR (conteúdo = TAG) para colar nos equipamentos. 3 por linha em A4. */
  gerarEtiquetasQr(equipamentos: Equipamento[]): void {
    if (!equipamentos.length) return;
    try {
      pdfMakeInstance.createPdf(this.montarEtiquetas(equipamentos)).open();
    } catch (error) {
      console.error('Erro ao gerar as etiquetas:', error);
    }
  }

  /** Bloco do responsável no rodapé: com a assinatura desenhada, quando houver. */
  private celulaAssinatura(rotuloResponsavel: string, dados: DadosRelatorioChecklist): any {
    const texto = `${rotuloResponsavel}: ${dados.responsavel || ''}\nMAT.: ${dados.matricula || ''}`;
    if (!dados.assinatura || !dados.assinatura.startsWith('data:image/png;base64,')) {
      return { text: `${texto}\n\nASSINATURA:`, style: 'infoField' };
    }
    return {
      stack: [
        { text: texto, style: 'infoField' },
        { text: 'ASSINATURA:', style: 'infoField', margin: [0, 4, 0, 0] },
        { image: dados.assinatura, fit: [180, 60], margin: [0, 2, 0, 0] },
        { text: `Assinado digitalmente no app${dados.assinadaEm ? ` em ${dados.assinadaEm}` : ''}.`, fontSize: 6, color: '#555555' }
      ]
    };
  }

  montarEtiquetas(equipamentos: Equipamento[]): any {
    const etiquetas = equipamentos.map(equipamento => ({
      stack: [
        { qr: equipamento.tag, fit: 120, alignment: 'center', margin: [0, 4, 0, 6] },
        { text: equipamento.tag, bold: true, fontSize: 14, alignment: 'center' },
        { text: equipamento.descricao, fontSize: 8, alignment: 'center', margin: [0, 2, 0, 0] },
        { text: equipamento.setor, fontSize: 7, color: '#555555', alignment: 'center' }
      ],
      margin: [4, 6, 4, 6]
    }));
    const linhas: any[][] = [];
    for (let i = 0; i < etiquetas.length; i += 3) {
      const linha: any[] = etiquetas.slice(i, i + 3);
      while (linha.length < 3) linha.push({ text: '' });
      linhas.push(linha);
    }
    return {
      pageSize: 'A4',
      pageMargins: [24, 24, 24, 24],
      content: [{
        table: { widths: ['*', '*', '*'], dontBreakRows: true, body: linhas },
        layout: {
          hLineStyle: () => ({ dash: { length: 4 } }),
          vLineStyle: () => ({ dash: { length: 4 } }),
          hLineColor: () => '#999999',
          vLineColor: () => '#999999'
        }
      }]
    };
  }

  private construirTabelasItens(itens: ItemChecklist[], respostas: Record<string, RespostaRelatorio>): any[] {
    const conteudo: any[] = [];
    if (!itens || itens.length === 0) return conteudo;

    let seccaoAtualTitle = '';
    let itensDaSeccao: ItemChecklist[] = [];

    itens.forEach((item) => {
      if (!item.tipoResposta) {
        if (itensDaSeccao.length > 0) {
          conteudo.push(this.gerarTabelaGrupo(seccaoAtualTitle, itensDaSeccao, respostas));
          itensDaSeccao = [];
        }
        seccaoAtualTitle = `${item.item} - ${item.descricao}`;
      } else {
        itensDaSeccao.push(item);
      }
    });

    if (itensDaSeccao.length > 0) {
      conteudo.push(this.gerarTabelaGrupo(seccaoAtualTitle, itensDaSeccao, respostas));
    }

    return conteudo;
  }

  private gerarTabelaGrupo(tituloGrupo: string, itens: ItemChecklist[], respostas: Record<string, RespostaRelatorio>): any {
    const cell = (text: string, alignment = 'left', style = 'tableBody', colSpan = 1) => ({
      text,
      style,
      alignment,
      colSpan,
      verticalAlignment: 'middle'
    });

    const body: any[] = [];

    if (tituloGrupo) {
      body.push([
        {
          text: tituloGrupo,
          style: 'sectionHeader',
          colSpan: 6,
          fillColor: '#e0e0e0',
          alignment: 'left',
          verticalAlignment: 'middle'
        },
        {}, {}, {}, {}, {}
      ]);
    }

    body.push([
      cell('Item', 'center', 'tableHeader'),
      cell('Verificação', 'left', 'tableHeader'),
      cell('OK', 'center', 'tableHeader'),
      cell('NC', 'center', 'tableHeader'),
      cell('NA', 'center', 'tableHeader'),
      cell('Resposta / Observação', 'left', 'tableHeader')
    ]);

    itens.forEach((item) => {
      const resposta = respostas[item.item] || { valor: '' };
      const classificacao = classificarResposta(item, resposta.valor);

      body.push([
        cell(item.item, 'center'),
        cell(item.descricao, 'left'),
        cell(classificacao === 'CONFORME' ? 'X' : '', 'center'),
        cell(classificacao === 'NAO_CONFORME' ? 'X' : '', 'center'),
        cell(classificacao === 'NAO_SE_APLICA' ? 'X' : '', 'center'),
        cell(this.textoRespostaObservacao(resposta), 'left')
      ]);
    });

    return {
      table: {
        headerRows: tituloGrupo ? 2 : 1,
        widths: [25, 160, 18, 18, 18, '*'],
        body: body
      },
      margin: [0, 0, 0, 6]
    };
  }

  /**
   * As colunas OK/NC/NA já mostram as respostas padrão. Respostas próprias do setor
   * (ex.: "RUIM", um número medido, um texto) aparecem escritas junto da observação.
   */
  private textoRespostaObservacao(resposta: RespostaRelatorio): string {
    const valor = resposta.valor === null || resposta.valor === undefined ? '' : String(resposta.valor).trim();
    const valorMaiusculo = valor.toLocaleUpperCase('pt-BR');
    const respostaPadrao = ['CONFORME', 'OK'].includes(valorMaiusculo) ||
      opcaoNaoSeAplica(valor) || opcoesNaoConformesPadrao([valor]).length > 0;
    const partes = [];
    if (valor && !respostaPadrao) partes.push(valor);
    if (resposta.observacao) partes.push(String(resposta.observacao));
    return partes.join(' — ');
  }
}
