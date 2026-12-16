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

  it('mostra o equipamento inspecionado no cabeçalho', () => {
    const doc = service.montarDocumento(checklist, { equipamento: 'EMP-01 · EMPILHADEIRA 2,5T', respostas: {} });
    expect(textos(doc.content).join('\n')).toContain('EQUIPAMENTO: EMP-01 · EMPILHADEIRA 2,5T');
  });

  it('monta etiquetas com QR contendo a TAG, três por linha', () => {
    const equipamento = (tag: string): any => ({
      id: tag, tag, descricao: 'EMPILHADEIRA', setor: 'OFICINA', local: '', modelo: '', numeroSerie: '',
      checklistCodigo: null, situacao: 'LIBERADO', motivoBloqueio: '', bloqueadoEm: null, bloqueadoPor: '', ativo: true
    });
    const doc = service.montarEtiquetas(['EMP-01', 'EMP-02', 'EMP-03', 'EMP-04'].map(equipamento));
    const json = JSON.stringify(doc.content);
    expect(json).toContain('"qr":"EMP-01"');
    expect(json).toContain('"qr":"EMP-04"');
    const tabela = doc.content.find((bloco: any) => bloco.table);
    expect(tabela.table.body.length).toBe(2);
    expect(tabela.table.body[0].length).toBe(3);
  });

  it('coloca a assinatura desenhada no rodapé do responsável', () => {
    const assinatura = 'data:image/png;base64,iVBORw0KGgo=';
    const doc = service.montarDocumento(checklist, { responsavel: 'JOÃO', assinatura, assinadaEm: '16/12/2026 10:00', respostas: {} });
    const json = JSON.stringify(doc.content);
    expect(json).toContain(`"image":"${assinatura}"`);
    expect(json).toContain('Assinado digitalmente no app em 16/12/2026 10:00.');
    const semAssinatura = JSON.stringify(service.montarDocumento(checklist, { respostas: {} }).content);
    expect(semAssinatura).not.toContain('"image"');
  });
});
