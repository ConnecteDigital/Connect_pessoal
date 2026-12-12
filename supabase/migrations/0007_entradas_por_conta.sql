-- =====================================================================
-- Entradas por conta (CNPJ) + atrasadas
--
-- Quem trabalha com mais de uma empresa quer saber em qual conta/CNPJ cada
-- entrada caiu e quanto falta para o limite do mês de cada uma.
--   contas_recebimento = onde o dinheiro entra (ex.: "Eletromark · Inter",
--   CNPJ, limite por mês). A entrada (compromisso natureza 'entrada') aponta
--   para uma delas.
-- Também: "pago" na conta fixa nova (a do mês que já venceu não fica
-- atrasada) e pagar várias parcelas de uma vez.
-- =====================================================================

create table public.contas_recebimento (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(btrim(nome)) > 0),
  banco text,
  -- CNPJ ou CPF, só os números (opcional)
  documento text check (documento ~ '^([0-9]{11}|[0-9]{14})$'),
  -- quanto pode entrar por mês nesta conta (opcional)
  limite_mensal numeric(12,2) check (limite_mensal > 0),
  cor text not null default '#16a34a',
  ordem int not null default 500,
  arquivada boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (user_id, id)
);
create unique index contas_recebimento_nome_unico on public.contas_recebimento (user_id, lower(nome));

alter table public.compromissos add column conta_recebimento_id uuid;
alter table public.compromissos
  add constraint compromissos_conta_recebimento_fk foreign key (user_id, conta_recebimento_id)
    references public.contas_recebimento (user_id, id) on delete set null (conta_recebimento_id),
  add constraint compromissos_conta_so_entrada check (natureza = 'entrada' or conta_recebimento_id is null);
create index compromissos_conta_recebimento on public.compromissos (conta_recebimento_id) where conta_recebimento_id is not null;

alter table public.contas_recebimento enable row level security;
create policy dono on public.contas_recebimento for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.contas_recebimento to authenticated;
grant all on public.contas_recebimento to service_role;

-- ---------- views: a conta da entrada ----------------------------------------
-- (colunas novas no fim: "create or replace view" só aceita acrescentar)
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
  end as situacao,
  c.conta_recebimento_id,
  cr.nome as conta_recebimento,
  cr.cor as conta_recebimento_cor
from public.parcelas p
join public.compromissos c on c.id = p.compromisso_id
left join public.categorias cat on cat.id = c.categoria_id
left join public.cartoes k on k.id = c.cartao_id
left join public.contas_recebimento cr on cr.id = c.conta_recebimento_id;

-- c.* mudou (coluna nova): recria
drop view public.v_compromissos;
create view public.v_compromissos with (security_invoker = true) as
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
  end as situacao,
  cr.nome as conta_recebimento
from public.compromissos c
left join public.categorias cat on cat.id = c.categoria_id
left join public.cartoes k on k.id = c.cartao_id
left join public.contas_recebimento cr on cr.id = c.conta_recebimento_id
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
revoke all on public.v_compromissos from anon, authenticated;
grant select on public.v_compromissos to authenticated;
grant all on public.v_compromissos to service_role;

-- ---------- criar: conta da entrada + "pago" na fixa ----------------------------
-- pago: "unica" → paga na data; "fixa" → as que já venceram (até hoje) ficam pagas
create or replace function public.criar_compromisso(p jsonb)
returns public.compromissos language plpgsql set search_path = '' as $$
declare
  c public.compromissos;
begin
  insert into public.compromissos (
    natureza, tipo, descricao, categoria_id, cartao_id, conta_recebimento_id, forma_pagamento,
    valor_parcela, valor_total, num_parcelas, parcelas_pagas_antes,
    data_compra, primeiro_vencimento, dia_vencimento, observacao, origem, origem_ref
  ) values (
    coalesce(p ->> 'natureza', 'saida'),
    coalesce(p ->> 'tipo', 'unica'),
    p ->> 'descricao',
    nullif(p ->> 'categoria_id', '')::uuid,
    nullif(p ->> 'cartao_id', '')::uuid,
    nullif(p ->> 'conta_recebimento_id', '')::uuid,
    nullif(p ->> 'forma_pagamento', ''),
    coalesce(nullif(p ->> 'valor', ''), nullif(p ->> 'valor_parcela', ''))::numeric,
    nullif(p ->> 'valor_total', '')::numeric,
    nullif(p ->> 'num_parcelas', '')::int,
    coalesce(nullif(p ->> 'parcelas_pagas_antes', '')::int, 0),
    coalesce(nullif(p ->> 'data_compra', '')::date, public.hoje()),
    nullif(p ->> 'primeiro_vencimento', '')::date,
    nullif(p ->> 'dia_vencimento', '')::int,
    nullif(btrim(p ->> 'observacao'), ''),
    coalesce(p ->> 'origem', 'manual'),
    nullif(p ->> 'origem_ref', '')
  ) returning * into c;

  if coalesce((p ->> 'pago')::boolean, false) then
    if c.tipo = 'unica' then
      update public.parcelas set pago_em = c.data_compra, valor_pago = valor
      where compromisso_id = c.id;
    elsif c.tipo = 'fixa' then
      update public.parcelas set pago_em = vencimento, valor_pago = valor
      where compromisso_id = c.id and vencimento <= public.hoje();
    end if;
  end if;
  select * into c from public.compromissos where id = c.id;
  return c;
end $$;

-- ---------- alterar: + conta_recebimento_id (só entrada) ------------------------
create or replace function public.alterar_compromisso(p_compromisso uuid, p jsonb, p_a_partir date default null)
returns public.compromissos language plpgsql set search_path = '' as $$
declare
  c public.compromissos;
  v_desde date := coalesce(p_a_partir, public.inicio_mes(public.hoje()));
  v_valor numeric(12,2);
  v_dia int;
  v_n int;
begin
  select * into c from public.compromissos where id = p_compromisso for update;
  if not found then raise exception 'Conta não encontrada.' using errcode = 'P0002'; end if;

  update public.compromissos set
    descricao = case when p ? 'descricao' then btrim(p ->> 'descricao') else descricao end,
    categoria_id = case when p ? 'categoria_id' then nullif(p ->> 'categoria_id', '')::uuid else categoria_id end,
    conta_recebimento_id = case when p ? 'conta_recebimento_id' and natureza = 'entrada'
                                then nullif(p ->> 'conta_recebimento_id', '')::uuid else conta_recebimento_id end,
    forma_pagamento = case when p ? 'forma_pagamento' and cartao_id is null then nullif(p ->> 'forma_pagamento', '') else forma_pagamento end,
    observacao = case when p ? 'observacao' then nullif(btrim(p ->> 'observacao'), '') else observacao end
  where id = c.id;

  if p ? 'valor' then
    v_valor := (p ->> 'valor')::numeric;
    if v_valor is null or v_valor < 0 then raise exception 'Valor inválido.'; end if;
    update public.compromissos
    set valor_parcela = v_valor,
        valor_total = case when tipo = 'parcelada' then v_valor * num_parcelas
                           when tipo = 'unica' then v_valor else null end
    where id = c.id;
    update public.parcelas set valor = v_valor
    where compromisso_id = c.id and pago_em is null and (c.tipo = 'unica' or vencimento >= v_desde);
  end if;

  if p ? 'dia_vencimento' and c.cartao_id is null and c.tipo <> 'unica' then
    v_dia := (p ->> 'dia_vencimento')::int;
    if v_dia is null or v_dia not between 1 and 31 then raise exception 'Dia de vencimento inválido.'; end if;
    update public.compromissos set dia_vencimento = v_dia where id = c.id;
    update public.parcelas set vencimento = public.dia_no_mes(vencimento, v_dia)
    where compromisso_id = c.id and pago_em is null and vencimento >= v_desde;
  end if;

  if p ? 'num_parcelas' and c.tipo = 'parcelada' then
    v_n := (p ->> 'num_parcelas')::int;
    if v_n is null or v_n <= c.parcelas_pagas_antes then raise exception 'Número de parcelas inválido.'; end if;
    if exists (select 1 from public.parcelas where compromisso_id = c.id and numero > v_n and pago_em is not null) then
      raise exception 'Já tem parcela paga depois da %ª.', v_n;
    end if;
    delete from public.parcelas where compromisso_id = c.id and numero > v_n;
    update public.compromissos
    set num_parcelas = v_n, valor_total = valor_parcela * v_n
    where id = c.id;
    perform public.gerar_parcelas(c.id);
  end if;

  select * into c from public.compromissos where id = p_compromisso;
  return c;
end $$;

-- ---------- pagar várias de uma vez (tela de atrasadas) ---------------------------
-- p_no_vencimento: true = cada uma paga no dia em que venceu; false = hoje
create or replace function public.pagar_parcelas(p_ids uuid[], p_no_vencimento boolean default false)
returns int language plpgsql set search_path = '' as $$
declare
  v_n int;
begin
  update public.parcelas
  set pago_em = case when p_no_vencimento then least(vencimento, public.hoje()) else public.hoje() end,
      valor_pago = valor
  where id = any(p_ids) and pago_em is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke execute on function public.pagar_parcelas(uuid[], boolean) from public, anon;
grant execute on function public.pagar_parcelas(uuid[], boolean) to authenticated, service_role;

-- ---------- conta "todo mês" que tem fim (financiamento, consórcio) ----------------
-- Vira parcelada com p_total parcelas contadas desde a 1ª: as já lançadas
-- (pagas ou não) continuam com o mesmo número; o resto é gerado até o fim.
create or replace function public.fixa_para_parcelada(p_compromisso uuid, p_total int)
returns public.compromissos language plpgsql set search_path = '' as $$
declare
  c public.compromissos;
begin
  select * into c from public.compromissos where id = p_compromisso for update;
  if not found or c.tipo <> 'fixa' then raise exception 'Conta fixa não encontrada.' using errcode = 'P0002'; end if;
  if p_total is null or p_total < 1 or p_total > 480 then raise exception 'Número de parcelas inválido (1 a 480).'; end if;
  if exists (select 1 from public.parcelas where compromisso_id = c.id and numero > p_total and pago_em is not null) then
    raise exception 'Já tem parcela paga depois da %ª.', p_total;
  end if;
  delete from public.parcelas where compromisso_id = c.id and numero > p_total;
  update public.compromissos
  set tipo = 'parcelada', num_parcelas = p_total, valor_total = valor_parcela * p_total,
      encerrado_em = null, meses_gerados = 0
  where id = c.id;
  perform public.gerar_parcelas(c.id);
  select * into c from public.compromissos where id = c.id;
  return c;
end $$;

revoke execute on function public.fixa_para_parcelada(uuid, int) from public, anon;
grant execute on function public.fixa_para_parcelada(uuid, int) to authenticated, service_role;
