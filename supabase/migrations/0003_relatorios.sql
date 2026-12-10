-- =====================================================================
-- Leituras prontas para as telas: agenda, contas, faturas, resumo do mês,
-- balanço mês a mês e gastos por categoria.
-- Regra de competência: tudo conta no mês do VENCIMENTO (é quando o dinheiro
-- sai). Compra no cartão em 10/12 que vence em 05/01 entra em janeiro.
-- Valor efetivo = valor pago (quando pago) ou o valor previsto.
-- =====================================================================

-- ---------- agenda: cada parcela com o que ela é ------------------------
create or replace view public.v_parcelas with (security_invoker = true) as
select
  p.id, p.user_id, p.compromisso_id, p.numero, p.vencimento, p.valor, p.pago_em, p.valor_pago,
  coalesce(p.valor_pago, p.valor) as valor_efetivo,
  p.observacao,
  c.natureza, c.tipo, c.descricao, c.categoria_id, c.cartao_id, c.forma_pagamento, c.data_compra,
  case when c.tipo = 'parcelada' then c.num_parcelas end as total_parcelas,
  cat.nome as categoria, cat.icone as categoria_icone, cat.cor as categoria_cor,
  k.nome as cartao,
  case
    when p.pago_em is not null then 'paga'
    when p.vencimento < public.hoje() then 'atrasada'
    when p.vencimento = public.hoje() then 'hoje'
    else 'aberta'
  end as situacao
from public.parcelas p
join public.compromissos c on c.id = p.compromisso_id
left join public.categorias cat on cat.id = c.categoria_id
left join public.cartoes k on k.id = c.cartao_id;

-- ---------- contas: cada compromisso com o andamento ----------------------
-- situacao: ativa · quitada (acabou de pagar, some das próximas) · encerrada (fixa cancelada)
create or replace view public.v_compromissos with (security_invoker = true) as
select
  c.*,
  cat.nome as categoria, cat.icone as categoria_icone, cat.cor as categoria_cor,
  k.nome as cartao,
  a.abertas as parcelas_abertas,
  c.parcelas_pagas_antes + a.pagas as parcelas_pagas,
  a.valor_aberto,
  a.valor_pago,
  a.proximo_vencimento,
  case when c.tipo = 'fixa' then c.encerrado_em else a.ultimo_vencimento end as termina_em,
  case
    when c.tipo = 'fixa' then case when c.encerrado_em is not null and a.abertas = 0 then 'encerrada' else 'ativa' end
    when a.abertas = 0 then 'quitada'
    else 'ativa'
  end as situacao
from public.compromissos c
left join public.categorias cat on cat.id = c.categoria_id
left join public.cartoes k on k.id = c.cartao_id
cross join lateral (
  select
    count(*) filter (where p.pago_em is null)::int as abertas,
    count(*) filter (where p.pago_em is not null)::int as pagas,
    coalesce(sum(p.valor) filter (where p.pago_em is null), 0)::numeric(12,2) as valor_aberto,
    coalesce(sum(p.valor_pago), 0)::numeric(12,2) as valor_pago,
    min(p.vencimento) filter (where p.pago_em is null) as proximo_vencimento,
    max(p.vencimento) as ultimo_vencimento
  from public.parcelas p where p.compromisso_id = c.id
) a;

-- ---------- faturas do cartão ----------------------------------------------
create or replace view public.v_faturas with (security_invoker = true) as
select
  c.user_id, c.cartao_id, k.nome as cartao, k.cor as cartao_cor, p.vencimento,
  case when k.dia_vencimento > k.dia_fechamento
       then public.dia_no_mes(p.vencimento, k.dia_fechamento)
       else public.dia_no_mes((p.vencimento - interval '1 month')::date, k.dia_fechamento)
  end as fechamento,
  sum(p.valor)::numeric(12,2) as total,
  coalesce(sum(p.valor) filter (where p.pago_em is null), 0)::numeric(12,2) as em_aberto,
  count(*)::int as itens,
  bool_and(p.pago_em is not null) as paga
from public.parcelas p
join public.compromissos c on c.id = p.compromisso_id
join public.cartoes k on k.id = c.cartao_id
group by c.user_id, c.cartao_id, k.nome, k.cor, k.dia_vencimento, k.dia_fechamento, p.vencimento;

-- ---------- resumo do mês (tela Início) -------------------------------------
create or replace function public.resumo_mes(p_mes date default null)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_hoje date := public.hoje();
  m0 date := public.inicio_mes(coalesce(p_mes, v_hoje));
  m1 date := public.fim_mes(m0);
  a0 date := public.inicio_mes((m0 - interval '1 month')::date);
  r jsonb;
begin
  perform public.garantir_recorrencias();

  with b as (
    select p.vencimento, p.pago_em, p.valor, coalesce(p.valor_pago, p.valor) as v, c.natureza, c.tipo
    from public.parcelas p join public.compromissos c on c.id = p.compromisso_id
    where p.user_id = (select auth.uid())
  )
  select jsonb_build_object(
    'mes', m0,
    'hoje', v_hoje,
    'entradas_previstas', coalesce(sum(v) filter (where natureza = 'entrada' and vencimento between m0 and m1), 0),
    'entradas_recebidas', coalesce(sum(v) filter (where natureza = 'entrada' and vencimento between m0 and m1 and pago_em is not null), 0),
    'saidas_previstas',   coalesce(sum(v) filter (where natureza = 'saida' and vencimento between m0 and m1), 0),
    'saidas_pagas',       coalesce(sum(v) filter (where natureza = 'saida' and vencimento between m0 and m1 and pago_em is not null), 0),
    'saidas_a_pagar',     coalesce(sum(valor) filter (where natureza = 'saida' and vencimento between m0 and m1 and pago_em is null), 0),
    'fixas_do_mes',       coalesce(sum(v) filter (where natureza = 'saida' and tipo = 'fixa' and vencimento between m0 and m1), 0),
    'parcelas_do_mes',    coalesce(sum(v) filter (where natureza = 'saida' and tipo = 'parcelada' and vencimento between m0 and m1), 0),
    'avulsos_do_mes',     coalesce(sum(v) filter (where natureza = 'saida' and tipo = 'unica' and vencimento between m0 and m1), 0),
    'saidas_mes_anterior', coalesce(sum(v) filter (where natureza = 'saida' and vencimento between a0 and m0 - 1), 0),
    'atrasadas_qtd',      count(*) filter (where natureza = 'saida' and pago_em is null and vencimento < v_hoje),
    'atrasadas_valor',    coalesce(sum(valor) filter (where natureza = 'saida' and pago_em is null and vencimento < v_hoje), 0),
    'hoje_qtd',           count(*) filter (where natureza = 'saida' and pago_em is null and vencimento = v_hoje),
    'hoje_valor',         coalesce(sum(valor) filter (where natureza = 'saida' and pago_em is null and vencimento = v_hoje), 0),
    'proximos_7_dias_valor', coalesce(sum(valor) filter (where natureza = 'saida' and pago_em is null and vencimento between v_hoje and v_hoje + 7), 0),
    'divida_total',       coalesce(sum(valor) filter (where natureza = 'saida' and tipo = 'parcelada' and pago_em is null), 0),
    'divida_parcelas',    count(*) filter (where natureza = 'saida' and tipo = 'parcelada' and pago_em is null)
  ) into r
  from b;

  return r || jsonb_build_object(
    'saldo_previsto', (r ->> 'entradas_previstas')::numeric - (r ->> 'saidas_previstas')::numeric,
    'saldo_atual',    (r ->> 'entradas_recebidas')::numeric - (r ->> 'saidas_pagas')::numeric
  );
end $$;

-- ---------- balanço mês a mês ------------------------------------------------
-- Dívida no fim do mês = parcelas de compras/financiamentos (já feitos até
-- aquele mês) que ainda não estavam pagas. Para o futuro, supõe que cada
-- parcela é paga no vencimento; parcela atrasada continua contando.
-- reducao_divida > 0 = a dívida caiu em relação ao mês anterior.
create or replace function public.balanco_mensal(p_ate date default null, p_meses int default 6)
returns table (
  mes date, entradas numeric, saidas numeric, saldo numeric,
  fixas numeric, parcelas numeric, avulsos numeric,
  divida_fim_mes numeric, reducao_divida numeric, variacao_saidas numeric
) language plpgsql set search_path = '' as $$
declare
  v_hoje date := public.hoje();
  v_ate date := public.inicio_mes(coalesce(p_ate, v_hoje));
  v_n int := greatest(1, least(coalesce(p_meses, 6), 60));
begin
  perform public.garantir_recorrencias();
  return query
  with meses as (
    select g::date as m, public.fim_mes(g::date) as f
    from generate_series((v_ate - make_interval(months => v_n))::date, v_ate, interval '1 month') g
  ),
  b as (
    select p.vencimento, p.pago_em, p.valor, coalesce(p.valor_pago, p.valor) as v,
           c.natureza, c.tipo, c.data_compra
    from public.parcelas p join public.compromissos c on c.id = p.compromisso_id
    where p.user_id = (select auth.uid())
  ),
  t as (
    select
      ms.m,
      coalesce(sum(b.v) filter (where b.natureza = 'entrada' and b.vencimento between ms.m and ms.f), 0) as ent,
      coalesce(sum(b.v) filter (where b.natureza = 'saida' and b.vencimento between ms.m and ms.f), 0) as sai,
      coalesce(sum(b.v) filter (where b.natureza = 'saida' and b.tipo = 'fixa' and b.vencimento between ms.m and ms.f), 0) as fix,
      coalesce(sum(b.v) filter (where b.natureza = 'saida' and b.tipo = 'parcelada' and b.vencimento between ms.m and ms.f), 0) as par,
      coalesce(sum(b.v) filter (where b.natureza = 'saida' and b.tipo = 'unica' and b.vencimento between ms.m and ms.f), 0) as avu,
      coalesce(sum(b.valor) filter (
        where b.natureza = 'saida' and b.tipo = 'parcelada' and b.data_compra <= ms.f
          and coalesce(b.pago_em, case when b.vencimento < v_hoje then 'infinity'::date else b.vencimento end) > ms.f
      ), 0) as div
    from meses ms left join b on true
    group by ms.m
  )
  select
    t.m, t.ent::numeric(12,2), t.sai::numeric(12,2), (t.ent - t.sai)::numeric(12,2),
    t.fix::numeric(12,2), t.par::numeric(12,2), t.avu::numeric(12,2),
    t.div::numeric(12,2),
    (lag(t.div) over (order by t.m) - t.div)::numeric(12,2),
    (t.sai - lag(t.sai) over (order by t.m))::numeric(12,2)
  from t
  order by t.m
  offset 1;  -- o primeiro mês só serve de base para a comparação
end $$;

-- ---------- gastos por categoria ---------------------------------------------
create or replace function public.gastos_por_categoria(p_inicio date, p_fim date, p_natureza text default 'saida')
returns table (categoria_id uuid, categoria text, icone text, cor text, total numeric, quantidade int, percentual numeric)
language sql stable set search_path = '' as $$
  with g as (
    select c.categoria_id, sum(coalesce(p.valor_pago, p.valor)) as total, count(*)::int as qtd
    from public.parcelas p join public.compromissos c on c.id = p.compromisso_id
    where p.user_id = (select auth.uid()) and c.natureza = p_natureza
      and p.vencimento between p_inicio and p_fim
    group by c.categoria_id
  )
  select g.categoria_id, coalesce(cat.nome, 'Sem categoria'), coalesce(cat.icone, 'tag'), coalesce(cat.cor, '#a8a29e'),
         g.total::numeric(12,2), g.qtd,
         round(100 * g.total / nullif(sum(g.total) over (), 0), 1)
  from g left join public.categorias cat on cat.id = g.categoria_id
  order by g.total desc
$$;

grant select on public.v_parcelas, public.v_compromissos, public.v_faturas to authenticated;
grant execute on function
  public.resumo_mes(date), public.balanco_mensal(date, int), public.gastos_por_categoria(date, date, text)
to authenticated;
