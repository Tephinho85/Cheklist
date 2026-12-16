import { TestBed } from '@angular/core/testing';
import { PdfService } from './pdf.service';
import { Checklist } from '../models/checklist.model';

describe('PdfService', () => {
  let service: PdfService;

  const checklist: Checklist = {
    codigo: '000010',
    revisao: '01',
    descricao: 'EMPILHADEIRA',
    setor: 'OFICINA',
    itens: [
      { item: '1', descricao: 'PNEUS', tipoResposta: null, opcoes: [], obrigatorio: false, observacaoTipo: null },
      {
        item: '1.1', descricao: 'ESTADO DOS PNEUS', tipoResposta: 'Selecao',
        opcoes: ['BOM', 'RUIM'], opcoesNaoConformes: ['RUIM'], obrigatorio: true, observacaoTipo: 'Texto Livre'
      },
      { item: '1.2', descricao: 'PRESSÃO (PSI)', tipoResposta: 'Numero', opcoes: [], obrigatorio: true, observacaoTipo: 'Texto Livre' }
    ]
  };

  function textos(no: unknown): string[] {
    if (typeof no === 'string') return [no];
    if (Array.isArray(no)) return no.flatMap(textos);
    if (no && typeof no === 'object') return Object.values(no).flatMap(textos);
    return [];
  }

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PdfService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('usa o título e o rótulo do setor e preenche o responsável', () => {
    const doc = service.montarDocumento(checklist, {
      tituloRelatorio: 'CHECKLIST DE OFICINA',
      rotuloResponsavel: 'MECÂNICO RESPONSÁVEL',
      responsavel: 'JOÃO DA SILVA',
      matricula: '8547',
      respostas: { '1.1': { valor: 'RUIM', observacao: 'PNEU CARECA' }, '1.2': { valor: 32 } }
    });
    const conteudo = textos(doc.content).join('\n');

    expect(conteudo).toContain('CHECKLIST DE OFICINA: EMPILHADEIRA');
    expect(conteudo).toContain('MECÂNICO RESPONSÁVEL: JOÃO DA SILVA');
    expect(conteudo).toContain('MAT.: 8547');
    expect(conteudo).toContain('SETOR: OFICINA');
    expect(conteudo).toContain('RUIM — PNEU CARECA');
    expect(conteudo).toContain('32');
    expect(conteudo).not.toContain('SESMT');
    expect(conteudo).not.toContain('DESOSSA');
  });

  it('marca NC na linha cuja resposta foi configurada como não conforme', () => {
    const doc = service.montarDocumento(checklist, { respostas: { '1.1': { valor: 'RUIM' } } });
    const tabela = doc.content.find((bloco: any) => bloco.table?.body?.some(
      (linha: any[]) => linha[0]?.text === '1.1'
    ));
    const linha = tabela.table.body.find((l: any[]) => l[0]?.text === '1.1');
    expect(linha.slice(2, 5).map((c: any) => c.text)).toEqual(['', 'X', '']);
  });
});
