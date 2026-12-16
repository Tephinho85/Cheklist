import { ItemChecklist } from '../models/checklist.model';
import { classificarResposta, descreverFaixa, opcoesNaoConformesPadrao, possuiLimites, respostaNaoConforme } from './conformidade';

function item(parcial: Partial<ItemChecklist>): ItemChecklist {
  return {
    item: '1.1',
    descricao: 'TESTE',
    tipoResposta: 'Selecao',
    opcoes: ['CONFORME', 'NÃO CONFORME', 'N/A'],
    obrigatorio: true,
    observacaoTipo: 'Texto Livre',
    ...parcial
  };
}

describe('conformidade', () => {
  it('mantém a regra antiga quando o item não marca opções não conformes', () => {
    const antigo = item({});
    expect(respostaNaoConforme(antigo, 'Não Conforme')).toBe(true);
    expect(respostaNaoConforme(antigo, 'NC')).toBe(true);
    expect(respostaNaoConforme(antigo, 'CONFORME')).toBe(false);
  });

  it('usa as opções marcadas no item (ex.: oficina com BOM/RUIM)', () => {
    const oficina = item({ opcoes: ['BOM', 'REGULAR', 'RUIM'], opcoesNaoConformes: ['RUIM'] });
    expect(respostaNaoConforme(oficina, 'ruim')).toBe(true);
    expect(respostaNaoConforme(oficina, 'REGULAR')).toBe(false);
  });

  it('não abre OS se o item foi configurado sem opções não conformes', () => {
    const semNc = item({ opcoesNaoConformes: [] });
    expect(respostaNaoConforme(semNc, 'NÃO CONFORME')).toBe(false);
  });

  it('ignora números e textos livres', () => {
    expect(respostaNaoConforme(item({ tipoResposta: 'Numero' }), 'NC')).toBe(false);
    expect(respostaNaoConforme(item({ tipoResposta: 'TextoLivre' }), 'NC')).toBe(false);
    expect(respostaNaoConforme(null, 'NC')).toBe(false);
  });

  it('classifica para as colunas OK / NC / NA do PDF', () => {
    const oficina = item({ opcoes: ['BOM', 'RUIM', 'NÃO SE APLICA'], opcoesNaoConformes: ['RUIM'] });
    expect(classificarResposta(oficina, 'BOM')).toBe('CONFORME');
    expect(classificarResposta(oficina, 'RUIM')).toBe('NAO_CONFORME');
    expect(classificarResposta(oficina, 'NÃO SE APLICA')).toBe('NAO_SE_APLICA');
    expect(classificarResposta(oficina, '')).toBeNull();
    expect(classificarResposta(item({ tipoResposta: 'Numero' }), '12')).toBeNull();
  });

  it('sugere as opções não conformes padrão a partir das opções digitadas', () => {
    expect(opcoesNaoConformesPadrao(['Conforme', 'Não Conforme', 'N/A'])).toEqual(['Não Conforme']);
    expect(opcoesNaoConformesPadrao(['BOM', 'RUIM'])).toEqual([]);
  });

  it('número fora dos limites é não conforme (vírgula aceita)', () => {
    const pressao = item({ tipoResposta: 'Numero', opcoes: [], limiteMinimo: 28, limiteMaximo: 35, unidade: 'PSI' });
    expect(possuiLimites(pressao)).toBe(true);
    expect(descreverFaixa(pressao)).toBe('28 a 35 PSI');
    expect(respostaNaoConforme(pressao, '30')).toBe(false);
    expect(respostaNaoConforme(pressao, '27,5')).toBe(true);
    expect(respostaNaoConforme(pressao, 36)).toBe(true);
    expect(respostaNaoConforme(pressao, '')).toBe(false);
    expect(classificarResposta(pressao, '30')).toBe('CONFORME');
    expect(classificarResposta(pressao, '40')).toBe('NAO_CONFORME');
  });

  it('aceita só mínimo ou só máximo', () => {
    const temperatura = item({ tipoResposta: 'Numero', opcoes: [], limiteMaximo: 90, unidade: '°C' });
    expect(descreverFaixa(temperatura)).toBe('máximo 90 °C');
    expect(respostaNaoConforme(temperatura, 95)).toBe(true);
    expect(respostaNaoConforme(temperatura, -5)).toBe(false);
  });
});
