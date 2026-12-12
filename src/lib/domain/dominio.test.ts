import { describe, expect, it } from 'vitest'
import { diaNoMes, diasEntre, fimMes, hojeBrasil, isoValido, mesesEntre, nomeMes, quando, somarDias, somarMeses } from './datas'
import { lerValor, reais } from './dinheiro'
import { simularParcelas, vencimentoFatura } from './parcelas'
import { validarLancamento } from './lancamento'
import { sugestoesDaIA, textoDaResposta } from './ia-lancamento'
import { contaSugerida, formatarDocumento, passaDoLimite, usoDasContas, type ContaBase } from './recebimento'

const C1 = '00000000-0000-0000-0000-0000000000c1'
const C2 = '00000000-0000-0000-0000-0000000000c2'
const C3 = '00000000-0000-0000-0000-0000000000c3'
const C4 = '00000000-0000-0000-0000-0000000000c4'
const K1 = '00000000-0000-0000-0000-0000000000f1'

describe('datas', () => {
  it('dia 31 em fevereiro vira o último dia', () => {
    expect(diaNoMes('2027-02-10', 31)).toBe('2027-02-28')
    expect(diaNoMes('2028-02-10', 31)).toBe('2028-02-29')
  })
  it('soma meses como o Postgres', () => {
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28')
    expect(somarMeses('2026-12-05', 27)).toBe('2029-03-05')
    expect(somarMeses('2026-03-15', -3)).toBe('2025-12-15')
  })
  it('hoje é o de Brasília', () => {
    // 02h UTC de 10/12 ainda é 09/12 em Brasília
    expect(hojeBrasil(new Date('2026-12-10T02:30:00Z'))).toBe('2026-12-09')
  })
  it('utilitários', () => {
    expect(fimMes('2027-02-03')).toBe('2027-02-28')
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02')
    expect(diasEntre('2026-12-10', '2026-12-15')).toBe(5)
    expect(mesesEntre('2026-12-05', '2029-03-05')).toBe(27)
    expect(nomeMes('2026-12-10')).toBe('dezembro de 2026')
    expect(nomeMes('2026-12-10', true)).toBe('dez/26')
    expect(quando('2026-12-11', '2026-12-10')).toBe('Amanhã')
    expect(quando('2026-12-07', '2026-12-10')).toBe('há 3 dias')
    expect(isoValido('2027-02-29')).toBe(false)
    expect(isoValido('2028-02-29')).toBe(true)
  })
})

describe('dinheiro', () => {
  it('lê do jeito brasileiro', () => {
    expect(lerValor('1.234,56')).toBe(1234.56)
    expect(lerValor('R$ 50')).toBe(50)
    expect(lerValor('1234.56')).toBe(1234.56)
    expect(lerValor('1.500')).toBe(1500)
    expect(lerValor('15.5')).toBe(15.5)
    expect(lerValor('2.400.000')).toBe(2400000)
    expect(lerValor(80)).toBe(80)
    expect(lerValor('abc')).toBeNull()
    expect(lerValor('')).toBeNull()
  })
  it('mostra em reais', () => {
    expect(reais(1234.5)).toBe('R$ 1.234,50')
  })
})

describe('parcelas (espelho do banco)', () => {
  it('fatura do cartão', () => {
    expect(vencimentoFatura(25, 5, '2026-12-10')).toBe('2027-01-05')
    expect(vencimentoFatura(25, 5, '2026-12-25')).toBe('2027-02-05')
    expect(vencimentoFatura(3, 10, '2026-12-02')).toBe('2026-12-10')
    expect(vencimentoFatura(3, 10, '2026-12-03')).toBe('2027-01-10')
  })
  it('geladeira 2.400 em 10x no cartão', () => {
    const s = simularParcelas({ tipo: 'parcelada', valorTotal: 2400, numParcelas: 10, dataCompra: '2026-12-10', cartao: { dia_fechamento: 25, dia_vencimento: 5 } })!
    expect(s.primeiroVencimento).toBe('2027-01-05')
    expect(s.parcelas.every((p) => p.valor === 240)).toBe(true)
    expect(s.terminaEm).toBe('2027-10-05')
  })
  it('1.000 em 3x: arredondamento na primeira', () => {
    const s = simularParcelas({ tipo: 'parcelada', valorTotal: 1000, numParcelas: 3, diaVencimento: 20, dataCompra: '2026-12-10' })!
    expect(s.parcelas.map((p) => p.valor)).toEqual([333.34, 333.33, 333.33])
    expect(s.primeiroVencimento).toBe('2026-12-20')
  })
  it('financiamento já em andamento', () => {
    const s = simularParcelas({ tipo: 'parcelada', valor: 1500, numParcelas: 48, parcelasPagasAntes: 20, dataCompra: '2025-04-01', primeiroVencimento: '2026-12-05' })!
    expect(s.parcelas).toHaveLength(28)
    expect(s.parcelas[0].numero).toBe(21)
    expect(s.terminaEm).toBe('2029-03-05')
    expect(s.valorTotal).toBe(72000)
  })
  it('conta fixa: próximo dia de vencimento', () => {
    const s = simularParcelas({ tipo: 'fixa', valor: 180, diaVencimento: 15, dataCompra: '2026-12-10', meses: 3 })!
    expect(s.parcelas.map((p) => p.vencimento)).toEqual(['2026-12-15', '2027-01-15', '2027-02-15'])
    const t = simularParcelas({ tipo: 'fixa', valor: 180, diaVencimento: 5, dataCompra: '2026-12-10', meses: 1 })!
    expect(t.primeiroVencimento).toBe('2027-01-05')
    expect(t.terminaEm).toBeNull()
  })
  it('inválidos', () => {
    expect(simularParcelas({ tipo: 'parcelada', valor: 10, dataCompra: '2026-12-10' })).toBeNull()
    expect(simularParcelas({ tipo: 'unica', dataCompra: '2026-12-10' })).toBeNull()
  })
})

describe('validarLancamento', () => {
  it('aceita gasto à vista', () => {
    const r = validarLancamento({ descricao: '  Gasolina ', valor: '80,50', pago: true })
    expect(r.ok && r.dados).toMatchObject({ descricao: 'Gasolina', valor: 80.5, tipo: 'unica', natureza: 'saida', pago: true })
  })
  it('cartão força crédito', () => {
    const r = validarLancamento({ descricao: 'Fone', valor_total: 300, tipo: 'parcelada', num_parcelas: 3, cartao_id: '00000000-0000-0000-0000-000000000001', forma_pagamento: 'pix' })
    expect(r.ok && r.dados.forma_pagamento).toBe('credito')
  })
  it('recusa o que não dá', () => {
    expect(validarLancamento({ valor: 10 }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x' }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x', valor: 0 }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x', valor: 'abc' }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x', valor: 10, tipo: 'parcelada' }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x', valor: 10, tipo: 'parcelada', num_parcelas: 3, parcelas_pagas_antes: 3 }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x', valor: 10, dia_vencimento: 32 }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x', valor: 10, data_compra: '2026-13-01' }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x', valor: 10, categoria_id: 'nao-e-uuid' }).ok).toBe(false)
    expect(validarLancamento({ descricao: 'x', valor: 10, natureza: 'entrada', cartao_id: '00000000-0000-0000-0000-000000000001' }).ok).toBe(false)
  })
})

describe('IA', () => {
  const ctx = {
    hoje: '2026-12-10',
    categorias: [
      { id: C1, nome: 'Combustível', natureza: 'saida' as const },
      { id: C2, nome: 'Casa e manutenção', natureza: 'saida' as const },
      { id: C3, nome: 'Outros gastos', natureza: 'saida' as const },
      { id: C4, nome: 'Salário', natureza: 'entrada' as const },
    ],
    cartoes: [{ id: K1, nome: 'Nubank' }],
  }
  it('converte a sugestão em lançamentos', () => {
    const r = sugestoesDaIA({
      resumo: 'Gasolina e geladeira',
      lancamentos: [
        { descricao: 'gasolina', natureza: 'saida', tipo: 'unica', valor: 80, categoria: 'combustivel', pago: true },
        { descricao: 'Geladeira', natureza: 'saida', tipo: 'parcelada', valor_total: '2.400', num_parcelas: 10, cartao: 'nubank', categoria: 'Casa' },
        { descricao: 'Salário', natureza: 'entrada', tipo: 'fixa', valor: 5000, dia_vencimento: 5, categoria: 'Salário' },
        { descricao: '', natureza: 'saida', tipo: 'unica' },
      ],
    }, ctx)
    expect(r.lancamentos).toHaveLength(3)
    expect(r.lancamentos[0]).toMatchObject({ descricao: 'Gasolina', categoria_id: C1, pago: true, data_compra: '2026-12-10', origem: 'ia' })
    expect(r.lancamentos[1]).toMatchObject({ tipo: 'parcelada', valor_total: 2400, num_parcelas: 10, cartao_id: K1, forma_pagamento: 'credito', categoria_id: C2, pago: false })
    expect(r.lancamentos[2]).toMatchObject({ natureza: 'entrada', tipo: 'fixa', dia_vencimento: 5, categoria_id: C4, valor_total: null })
    expect(r.resumo).toBe('Gasolina e geladeira')
  })
  it('categoria desconhecida cai em "Outros"; parcelada sem parcelas vira única', () => {
    const r = sugestoesDaIA({ lancamentos: [{ descricao: 'Presente', natureza: 'saida', tipo: 'parcelada', valor: 50, categoria: 'xyz' }] }, ctx)
    expect(r.lancamentos[0]).toMatchObject({ categoria_id: C3, tipo: 'unica', num_parcelas: null })
  })
  it('a sugestão passa na validação', () => {
    const r = sugestoesDaIA({ lancamentos: [{ descricao: 'Sofá', natureza: 'saida', tipo: 'parcelada', valor_total: 1000, num_parcelas: 3 }] }, ctx)
    expect(validarLancamento(r.lancamentos[0]).ok).toBe(true)
  })
  it('lê a resposta do Gemini', () => {
    expect(textoDaResposta({ status: 'completed', output_text: '```json\n{"lancamentos":[]}\n```' })).toEqual({ ok: true, dados: { lancamentos: [] } })
    expect(textoDaResposta({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: '{"a":1}' }] }] }).ok).toBe(true)
    expect(textoDaResposta({ status: 'failed' }).ok).toBe(false)
    expect(textoDaResposta({ output_text: '[]' }).ok).toBe(false)
  })
})

import { textoDoAviso } from './avisos'
describe('aviso de vencimento', () => {
  it('junta as contas do dia', () => {
    const t = textoDoAviso([
      { parcela_id: '1', descricao: 'Luz', valor: 180, dias_para_vencer: 0 },
      { parcela_id: '2', descricao: 'Sofá', valor: 333.34, dias_para_vencer: 0 },
    ])!
    expect(t.titulo).toBe('2 contas vencem hoje · R$ 513,34')
    expect(t.corpo).toBe('Hoje: Luz R$ 180,00, Sofá R$ 333,34')
  })
  it('avisa antes', () => {
    expect(textoDoAviso([{ parcela_id: '1', descricao: 'Internet', valor: 99.9, dias_para_vencer: 1 }])!.titulo).toBe('Conta vence amanhã · R$ 99,90')
    expect(textoDoAviso([])).toBeNull()
  })
})

import { proximoFechamento, resumoCartao } from './carteira'
describe('carteira', () => {
  const nubank = { id: 'n', nome: 'Nubank', final: '4521', cor: '#6d28d9', dia_fechamento: 25, dia_vencimento: 5, limite: 8000 }
  it('próximo fechamento', () => {
    expect(proximoFechamento(25, '2026-12-10')).toBe('2026-12-25')
    expect(proximoFechamento(25, '2026-12-25')).toBe('2027-01-25')
  })
  it('fatura aberta, fechada a pagar e limite', () => {
    const r = resumoCartao(nubank, [
      { cartao_id: 'n', vencimento: '2026-12-05', fechamento: '2026-11-25', total: 400, em_aberto: 400, itens: 2, paga: false },
      { cartao_id: 'n', vencimento: '2027-01-05', fechamento: '2026-12-25', total: 340, em_aberto: 340, itens: 3, paga: false },
      { cartao_id: 'n', vencimento: '2027-02-05', fechamento: '2027-01-25', total: 330, em_aberto: 330, itens: 1, paga: false },
      { cartao_id: 'x', vencimento: '2027-01-05', fechamento: '2026-12-25', total: 999, em_aberto: 999, itens: 1, paga: false },
    ], '2026-12-10')
    expect(r.fechada?.vencimento).toBe('2026-12-05')
    expect(r.aberta.vencimento).toBe('2027-01-05')
    expect(r.comprometido).toBe(1070)
    expect(r.disponivel).toBe(6930)
  })
  it('cartão sem compras no ciclo', () => {
    const r = resumoCartao(nubank, [], '2026-12-26')
    expect(r.aberta).toMatchObject({ total: 0, fechamento: '2027-01-25', vencimento: '2027-02-05' })
    expect(r.fechada).toBeNull()
  })
})

describe('entradas por conta (CNPJ)', () => {
  const conta = (id: string, ordem: number, limite: number | null): ContaBase =>
    ({ id, nome: `Empresa ${ordem}`, banco: null, documento: null, limite_mensal: limite, cor: '#000000', ordem, arquivada: false })
  const contas = [conta(C2, 2, 15000), conta(C1, 1, 15000), conta(C3, 3, 15000)]
  const entradas = [
    { conta_recebimento_id: C1, vencimento: '2026-12-05', pago_em: '2026-12-05', valor_efetivo: 9000 },
    { conta_recebimento_id: C1, vencimento: '2026-12-20', pago_em: null, valor_efetivo: 6000 },
    // caiu em dezembro mas estava previsto para novembro
    { conta_recebimento_id: C2, vencimento: '2026-11-28', pago_em: '2026-12-02', valor_efetivo: 13000 },
    { conta_recebimento_id: C2, vencimento: '2026-11-10', pago_em: '2026-11-10', valor_efetivo: 4000 },
    { conta_recebimento_id: null, vencimento: '2026-12-01', pago_em: '2026-12-01', valor_efetivo: 500 },
  ]
  const usos = usoDasContas(contas, entradas, '2026-12-10')

  it('soma por conta no mês em que caiu, na ordem do cadastro', () => {
    expect(usos.map((u) => u.id)).toEqual([C1, C2, C3])
    expect(usos[0]).toMatchObject({ recebido: 9000, previsto: 15000, folga: 0, situacao: 'batido' })
    expect(usos[1]).toMatchObject({ recebido: 13000, previsto: 13000, folga: 2000, situacao: 'perto', ano: 17000 })
    expect(usos[2]).toMatchObject({ previsto: 0, situacao: 'livre' })
  })
  it('sugere a primeira com folga', () => {
    expect(contaSugerida(usos)?.id).toBe(C2)
    expect(passaDoLimite(usos[1], 2500)).toBe(500)
    expect(passaDoLimite(usos[1], 1500)).toBe(0)
  })
  it('sem limite cadastrado não sugere', () => {
    expect(contaSugerida(usoDasContas([conta(C1, 1, null)], [], '2026-12-10'))).toBeNull()
  })
  it('formata CNPJ e CPF', () => {
    expect(formatarDocumento('12345678000190')).toBe('12.345.678/0001-90')
    expect(formatarDocumento('12345678901')).toBe('123.456.789-01')
  })
  it('entrada guarda a conta; gasto não', () => {
    const e = validarLancamento({ natureza: 'entrada', tipo: 'unica', descricao: 'Pix', valor: 10, conta_recebimento_id: C1 })
    expect(e.ok && e.dados.conta_recebimento_id).toBe(C1)
    const g = validarLancamento({ natureza: 'saida', tipo: 'unica', descricao: 'x', valor: 10, conta_recebimento_id: C1 })
    expect(g.ok && g.dados.conta_recebimento_id).toBeNull()
  })
  it('conta fixa aceita "já paguei"', () => {
    const f = validarLancamento({ tipo: 'fixa', descricao: 'Internet', valor: 100, pago: true })
    expect(f.ok && f.dados.pago).toBe(true)
  })
})
