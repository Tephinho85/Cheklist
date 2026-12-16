import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assinaturaValida, dataLocalMaisDias, diasDePrazo, imagemValida, itensQueBloqueiam, normalizarNomeSetor,
  paraNumero, respostaNaoConforme, TAMANHO_MAXIMO_ASSINATURA,
  diasEntre, indicadoresEquipamento, intervalosBloqueio, planoPrecisaDeOs, resumoOrdens, situacaoPlano, somarDiasData
} from '../src/regras.js';

test('prazo automático soma dias corridos na data local da empresa', () => {
  // 16/12/2026 23:30 em São Paulo ainda é dia 16 (já é dia 17 em UTC).
  const aberturaNoite = new Date('2026-12-17T02:30:00Z');
  assert.equal(dataLocalMaisDias(aberturaNoite, 0), '2026-12-16');
  assert.equal(dataLocalMaisDias(aberturaNoite, 3), '2026-12-19');
  // Vira mês e ano corretamente.
  assert.equal(dataLocalMaisDias(new Date('2026-12-30T15:00:00Z'), 7), '2027-01-06');
});

test('dias de prazo aceitam apenas inteiros de 0 a 365', () => {
  assert.equal(diasDePrazo(undefined, 7), 7);
  assert.equal(diasDePrazo('', 7), 7);
  assert.equal(diasDePrazo('3', 7), 3);
  assert.equal(diasDePrazo(0, 7), 0);
  assert.ok(Number.isNaN(diasDePrazo(-1, 7)));
  assert.ok(Number.isNaN(diasDePrazo(2.5, 7)));
  assert.ok(Number.isNaN(diasDePrazo(400, 7)));
});

test('nome do setor fica em maiúsculas e sem espaços extras', () => {
  assert.equal(normalizarNomeSetor('  manutenção   geral '), 'MANUTENÇÃO GERAL');
});

test('foto só é aceita se o conteúdo for realmente a imagem declarada', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = Buffer.from('RIFF0000WEBPVP8 ', 'ascii');
  assert.equal(imagemValida(jpeg, 'image/jpeg'), true);
  assert.equal(imagemValida(png, 'image/png'), true);
  assert.equal(imagemValida(webp, 'image/webp'), true);
  assert.equal(imagemValida(jpeg, 'image/png'), false);
  assert.equal(imagemValida(Buffer.from('<html><script>x</script></html>'), 'image/jpeg'), false);
  assert.equal(imagemValida(Buffer.alloc(4), 'image/jpeg'), false);
});

test('número fora da faixa é não conforme; dentro, vazio ou sem limite não é', () => {
  const pressao = { item: '1.2', tipoResposta: 'Numero', limiteMinimo: 28, limiteMaximo: 35 };
  assert.equal(respostaNaoConforme(pressao, 27.9), true);
  assert.equal(respostaNaoConforme(pressao, '36'), true);
  assert.equal(respostaNaoConforme(pressao, '30,5'), false);
  assert.equal(respostaNaoConforme(pressao, 28), false);
  assert.equal(respostaNaoConforme(pressao, ''), false);
  assert.equal(respostaNaoConforme({ tipoResposta: 'Numero', limiteMinimo: 10 }, 9), true);
  assert.equal(respostaNaoConforme({ tipoResposta: 'Numero', limiteMaximo: null }, 999), false);
  assert.equal(paraNumero('abc'), null);
});

test('seleção segue as opções marcadas ou a regra antiga', () => {
  assert.equal(respostaNaoConforme({ tipoResposta: 'Selecao' }, 'Não Conforme'), true);
  assert.equal(respostaNaoConforme({ tipoResposta: 'Selecao', opcoesNaoConformes: ['RUIM'] }, 'ruim'), true);
  assert.equal(respostaNaoConforme({ tipoResposta: 'Selecao', opcoesNaoConformes: ['RUIM'] }, 'NC'), false);
  assert.equal(respostaNaoConforme({ tipoResposta: 'TextoLivre' }, 'NC'), false);
});

test('só itens marcados como críticos e não conformes bloqueiam o equipamento', () => {
  const itens = [
    { item: '1', descricao: 'PNEUS', tipoResposta: null },
    { item: '1.1', descricao: 'FREIO', tipoResposta: 'Selecao', opcoesNaoConformes: ['RUIM'], bloqueiaEquipamento: true },
    { item: '1.2', descricao: 'PRESSÃO', tipoResposta: 'Numero', limiteMinimo: 28, bloqueiaEquipamento: true },
    { item: '1.3', descricao: 'LIMPEZA', tipoResposta: 'Selecao', opcoesNaoConformes: ['RUIM'] }
  ];
  const respostas = [
    { item: '1.1', resposta: 'BOM' },
    { item: '1.2', resposta: 20 },
    { item: '1.3', resposta: 'RUIM' },
    { item: '__CHECKLIST_METADATA__', resposta: '' }
  ];
  assert.deepEqual(itensQueBloqueiam(itens, respostas).map(item => item.item), ['1.2']);
  assert.deepEqual(itensQueBloqueiam(itens, [{ item: '1.1', resposta: 'BOM' }]), []);
  assert.deepEqual(itensQueBloqueiam(null, respostas), []);
});

test('aceita só assinatura PNG em data URL de até 200 KB', () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  const dataUrl = `data:image/png;base64,${png.toString('base64')}`;
  assert.equal(assinaturaValida(dataUrl), dataUrl);
  assert.equal(assinaturaValida(`data:image/jpeg;base64,${png.toString('base64')}`), null);
  assert.equal(assinaturaValida('data:image/png;base64,' + Buffer.from('nao e png nada').toString('base64')), null);
  assert.equal(assinaturaValida('data:image/png;base64,@@@'), null);
  const grande = Buffer.concat([png, Buffer.alloc(TAMANHO_MAXIMO_ASSINATURA)]);
  assert.equal(assinaturaValida(`data:image/png;base64,${grande.toString('base64')}`), null);
  assert.equal(assinaturaValida(null), null);
});

test('plano preventivo abre OS dentro da antecedência e informa a situação', () => {
  const plano = { active: true, next_due: '2026-12-20', lead_days: 7 };
  assert.equal(somarDiasData('2026-12-28', 7), '2027-01-04');
  assert.equal(diasEntre('2026-12-16', '2026-12-20'), 4);
  assert.equal(planoPrecisaDeOs(plano, '2026-12-12'), false);
  assert.equal(planoPrecisaDeOs(plano, '2026-12-13'), true);
  assert.equal(planoPrecisaDeOs({ ...plano, active: false }, '2026-12-19'), false);
  assert.deepEqual(situacaoPlano(plano, '2026-12-01'), { situacao: 'EM_DIA', dias: 19 });
  assert.deepEqual(situacaoPlano(plano, '2026-12-16'), { situacao: 'PROXIMO', dias: 4 });
  assert.deepEqual(situacaoPlano(plano, '2026-12-22'), { situacao: 'VENCIDO', dias: -2 });
});

test('bloqueios recortados no período, inclusive o que começou antes e o que segue aberto', () => {
  const inicio = Date.parse('2026-12-01T00:00:00Z');
  const fim = Date.parse('2026-12-11T00:00:00Z');
  const eventos = [
    { event_type: 'BLOQUEIO', created_at: '2026-11-30T00:00:00Z' },
    { event_type: 'LIBERACAO', created_at: '2026-12-02T00:00:00Z' },
    { event_type: 'BLOQUEIO', created_at: '2026-12-10T00:00:00Z' }
  ];
  const intervalos = intervalosBloqueio(eventos, inicio, fim);
  assert.equal(intervalos.length, 2);
  assert.equal(intervalos[0].inicio, inicio);
  assert.equal(intervalos[1].fim, fim);
});

test('MTTR, MTBF e disponibilidade do equipamento', () => {
  const inicio = Date.parse('2026-12-01T00:00:00Z');
  const fim = Date.parse('2026-12-11T00:00:00Z'); // 240 h
  const ordens = [
    { origin: 'CHECKLIST', status: 'CONCLUIDA', opened_at: '2026-12-02T00:00:00Z', completed_at: '2026-12-02T10:00:00Z' },
    { origin: 'AVULSA', status: 'CONCLUIDA', opened_at: '2026-12-05T00:00:00Z', completed_at: '2026-12-05T06:00:00Z' },
    { origin: 'PREVENTIVA', status: 'CONCLUIDA', opened_at: '2026-12-06T00:00:00Z', completed_at: '2026-12-07T00:00:00Z' }
  ];
  const eventos = [
    { event_type: 'BLOQUEIO', created_at: '2026-12-02T00:00:00Z' },
    { event_type: 'LIBERACAO', created_at: '2026-12-03T00:00:00Z' } // 24 h parado
  ];
  const resultado = indicadoresEquipamento({ inicio, fim, ordens, eventos });
  assert.equal(resultado.falhas, 2);
  assert.equal(resultado.mttrHoras, 8);
  assert.equal(resultado.horasParado, 24);
  assert.equal(resultado.mtbfHoras, 108);
  assert.equal(resultado.disponibilidade, 0.9);
  const semFalhas = indicadoresEquipamento({ inicio, fim, ordens: [], eventos: [] });
  assert.equal(semFalhas.mtbfHoras, null);
  assert.equal(semFalhas.mttrHoras, null);
  assert.equal(semFalhas.disponibilidade, 1);
});

test('resumo das OS: prazo, atraso, criticidade e cumprimento das preventivas', () => {
  const inicio = Date.parse('2026-12-01T00:00:00Z');
  const fim = Date.parse('2027-01-01T00:00:00Z');
  const ordens = [
    { origin: 'CHECKLIST', status: 'CONCLUIDA', opened_at: '2026-12-02T10:00:00Z', completed_at: '2026-12-03T10:00:00Z',
      completed_date: '2026-12-03', correction_deadline: '2026-12-05', criticality: 'ALTA' },
    { origin: 'AVULSA', status: 'CONCLUIDA', opened_at: '2026-12-02T10:00:00Z', completed_at: '2026-12-09T10:00:00Z',
      completed_date: '2026-12-09', correction_deadline: '2026-12-05', criticality: 'BAIXA' },
    { origin: 'CHECKLIST', status: 'PENDENTE', opened_at: '2026-12-04T10:00:00Z', correction_deadline: '2026-12-10', criticality: 'CRITICA' },
    { origin: 'PREVENTIVA', status: 'CONCLUIDA', opened_at: '2026-12-01T10:00:00Z', completed_at: '2026-12-08T10:00:00Z',
      completed_date: '2026-12-08', correction_deadline: '2026-12-08' },
    { origin: 'PREVENTIVA', status: 'PENDENTE', opened_at: '2026-12-05T10:00:00Z', correction_deadline: '2026-12-12' },
    { origin: 'PREVENTIVA', status: 'PENDENTE', opened_at: '2026-12-14T10:00:00Z', correction_deadline: '2026-12-30' }
  ];
  const resumo = resumoOrdens(ordens, inicio, fim, '2026-12-16');
  assert.equal(resumo.abertas, 6);
  assert.equal(resumo.abertasPreventivas, 3);
  assert.equal(resumo.concluidas, 3);
  assert.equal(Math.round(resumo.percentualNoPrazo), 67);
  assert.equal(resumo.emAberto, 3);
  assert.equal(resumo.atrasadas, 2);
  assert.equal(resumo.porCriticidade.CRITICA, 1);
  assert.equal(resumo.porCriticidade.SEM, 2);
  assert.equal(resumo.preventivasPrevistas, 2);
  assert.equal(resumo.preventivasEmDia, 1);
  assert.equal(resumo.cumprimentoPreventivas, 50);
});
