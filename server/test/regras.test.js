import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assinaturaValida, dataLocalMaisDias, diasDePrazo, imagemValida, itensQueBloqueiam, normalizarNomeSetor,
  paraNumero, respostaNaoConforme, TAMANHO_MAXIMO_ASSINATURA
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
