-- =====================================================================
-- Parcelas: geração automática, fatura do cartão, pagar/quitar/alterar
-- =====================================================================

-- ---------- fatura do cartão --------------------------------------------
-- Compra no dia do fechamento ou depois cai na fatura seguinte (regra comum
-- dos bancos: o dia do fechamento é o "melhor dia de compra").
create or replace function public.vencimento_fatura(p_dia_fechamento int, p_dia_vencimento int, p_data_compra date)
returns date language plpgsql immutable set search_path = '' as $$
declare
  v_fechamento date := public.dia_no_mes(p_data_compra, p_dia_fechamento);
begin
  if p_data_compra >= v_fechamento then
    v_fechamento := public.dia_no_mes((p_data_compra + interval '1 month')::date, p_dia_fechamento);
  end if;
  if p_dia_vencimento > p_dia_fechamento then
    return public.dia_no_mes(v_fechamento, p_dia_vencimento);
  end if;
  return public.dia_no_mes((v_fechamento + interval '1 month')::date, p_dia_vencimento);
end $$;

-- ---------- completa o compromisso antes de gravar ----------------------
create or replace function public.compromisso_completar()
returns trigger language plpgsql set search_path = '' as $$
declare
  k public.cartoes;
  v date;
begin
  new.descricao := btrim(new.descricao);
  new.data_compra := coalesce(new.data_compra, public.hoje());

  if new.cartao_id is not null then
    select * into k from public.cartoes where id = new.cartao_id and user_id = new.user_id;
    if not found then raise exception 'Cartão não encontrado.' using errcode = 'P0002'; end if;
    new.forma_pagamento := 'credito';
    new.dia_vencimento := k.dia_vencimento;
    if new.primeiro_vencimento is null then
      new.primeiro_vencimento := public.vencimento_fatura(k.dia_fechamento, k.dia_vencimento, new.data_compra);
    end if;
  end if;

  if new.primeiro_vencimento is null then
    if new.tipo = 'unica' or new.dia_vencimento is null then
      new.primeiro_vencimento := new.data_compra;
    else
      -- próximo dia "dia_vencimento" a partir da data da compra/contratação
      v := public.dia_no_mes(new.data_compra, new.dia_vencimento);
      if v < new.data_compra then
        v := public.dia_no_mes((new.data_compra + interval '1 month')::date, new.dia_vencimento);
      end if;
      new.primeiro_vencimento := v;
    end if;
  end if;
  new.dia_vencimento := coalesce(new.dia_vencimento, extract(day from new.primeiro_vencimento)::int);

  if new.tipo = 'unica' then
    new.num_parcelas := 1;
    new.valor_parcela := coalesce(new.valor_parcela, new.valor_total);
    new.valor_total := new.valor_parcela;
  elsif new.tipo = 'parcelada' then
    if new.num_parcelas is null then
      raise exception 'Informe em quantas parcelas.' using errcode = '23502';
    end if;
    if new.valor_parcela is null and new.valor_total is not null then
      new.valor_parcela := trunc(new.valor_total / new.num_parcelas, 2);
    end if;
    if new.valor_total is null and new.valor_parcela is not null then
      new.valor_total := new.valor_parcela * new.num_parcelas;
    end if;
  else
    new.num_parcelas := null;
    new.valor_total := null;
  end if;

  if new.valor_parcela is null then
    raise exception 'Informe o valor.' using errcode = '23502';
  end if;
  return new;
end $$;

create trigger compromissos_completar before insert on public.compromissos
  for each row execute function public.compromisso_completar();

-- ---------- gera as parcelas que faltam ---------------------------------
-- Pode rodar quantas vezes quiser: só cria o que ainda não existe.
--   unica     → 1 parcela
--   parcelada → da (parcelas_pagas_antes + 1) até num_parcelas
--   fixa      → mês a mês até o horizonte (ou até encerrado_em)
create or replace function public.gerar_parcelas(p_compromisso uuid, p_ate date default null)
returns int language plpgsql set search_path = '' as $$
declare
  c public.compromissos;
  k int;
  v_venc date;
  v_lim date;
  v_resto numeric(12,2) := 0;
  v_criadas int := 0;
  v_n int;
begin
  select * into c from public.compromissos where id = p_compromisso;
  if not found then return 0; end if;

  if c.tipo = 'unica' then
    insert into public.parcelas (user_id, compromisso_id, numero, vencimento, valor)
    values (c.user_id, c.id, 1, c.primeiro_vencimento, c.valor_parcela)
    on conflict (compromisso_id, numero) do nothing;
    get diagnostics v_criadas = row_count;

  elsif c.tipo = 'parcelada' then
    -- a diferença de arredondamento (ex.: 1000 em 3x = 333,34 + 333,33 + 333,33)
    -- vai na primeira parcela; diferença maior que isso é juros, não mexe
    if c.parcelas_pagas_antes = 0 and c.valor_total is not null then
      v_resto := c.valor_total - c.valor_parcela * c.num_parcelas;
      if v_resto < 0 or v_resto >= 0.01 * c.num_parcelas then v_resto := 0; end if;
    end if;
    for k in (c.parcelas_pagas_antes + 1) .. c.num_parcelas loop
      v_venc := public.dia_no_mes(
        (c.primeiro_vencimento + make_interval(months => k - c.parcelas_pagas_antes - 1))::date,
        c.dia_vencimento);
      insert into public.parcelas (user_id, compromisso_id, numero, vencimento, valor)
      values (c.user_id, c.id, k, v_venc,
              c.valor_parcela + case when k = c.parcelas_pagas_antes + 1 then v_resto else 0 end)
      on conflict (compromisso_id, numero) do nothing;
      get diagnostics v_n = row_count;
      v_criadas := v_criadas + v_n;
    end loop;

  else
    v_lim := least(coalesce(c.encerrado_em, 'infinity'::date), coalesce(p_ate, public.horizonte()));
    k := c.meses_gerados;
    loop
      v_venc := public.dia_no_mes((c.primeiro_vencimento + make_interval(months => k))::date, c.dia_vencimento);
      exit when v_venc > v_lim;
      insert into public.parcelas (user_id, compromisso_id, numero, vencimento, valor)
      values (c.user_id, c.id, k + 1, v_venc, c.valor_parcela)
      on conflict (compromisso_id, numero) do nothing;
      get diagnostics v_n = row_count;
      v_criadas := v_criadas + v_n;
      k := k + 1;
    end loop;
    if k <> c.meses_gerados then
      update public.compromissos set meses_gerados = k where id = c.id;
    end if;
  end if;
  return v_criadas;
end $$;

create or replace function public.compromisso_gerar()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform public.gerar_parcelas(new.id);
  return null;
end $$;

create trigger compromissos_gerar after insert on public.compromissos
  for each row execute function public.compromisso_gerar();

-- Estende as contas fixas da pessoa logada até o horizonte (chamada pelos resumos).
create or replace function public.garantir_recorrencias()
returns int language plpgsql set search_path = '' as $$
declare
  r record;
  v_total int := 0;
begin
  for r in
    select c.id from public.compromissos c
    where c.user_id = (select auth.uid()) and c.tipo = 'fixa'
      and public.dia_no_mes((c.primeiro_vencimento + make_interval(months => c.meses_gerados))::date, c.dia_vencimento)
          <= least(coalesce(c.encerrado_em, 'infinity'::date), public.horizonte())
  loop
    v_total := v_total + public.gerar_parcelas(r.id);
  end loop;
  return v_total;
end $$;

-- ---------- criar (o jeito recomendado de lançar) ---------------------------
-- Campos aceitos (jsonb): tipo, natureza, descricao, valor (= valor da parcela
-- ou do gasto), valor_total, num_parcelas, parcelas_pagas_antes, data_compra,
-- primeiro_vencimento, dia_vencimento, categoria_id, cartao_id,
-- forma_pagamento, observacao, origem, origem_ref, pago (true = já pago na
-- data da compra; só para "unica").
create or replace function public.criar_compromisso(p jsonb)
returns public.compromissos language plpgsql set search_path = '' as $$
declare
  c public.compromissos;
begin
  insert into public.compromissos (
    natureza, tipo, descricao, categoria_id, cartao_id, forma_pagamento,
    valor_parcela, valor_total, num_parcelas, parcelas_pagas_antes,
    data_compra, primeiro_vencimento, dia_vencimento, observacao, origem, origem_ref
  ) values (
    coalesce(p ->> 'natureza', 'saida'),
    coalesce(p ->> 'tipo', 'unica'),
    p ->> 'descricao',
    nullif(p ->> 'categoria_id', '')::uuid,
    nullif(p ->> 'cartao_id', '')::uuid,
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

  if coalesce((p ->> 'pago')::boolean, false) and c.tipo = 'unica' then
    update public.parcelas set pago_em = c.data_compra, valor_pago = valor
    where compromisso_id = c.id;
  end if;
  -- relê: a geração das parcelas (trigger after) atualiza meses_gerados
  select * into c from public.compromissos where id = c.id;
  return c;
end $$;

-- ---------- pagar / desfazer ----------------------------------------------

create or replace function public.pagar_parcela(p_parcela uuid, p_data date default null, p_valor numeric default null)
returns public.parcelas language plpgsql set search_path = '' as $$
declare
  r public.parcelas;
begin
  update public.parcelas
  set pago_em = coalesce(p_data, public.hoje()), valor_pago = coalesce(p_valor, valor)
  where id = p_parcela
  returning * into r;
  if not found then raise exception 'Parcela não encontrada.' using errcode = 'P0002'; end if;
  return r;
end $$;

create or replace function public.desfazer_pagamento(p_parcela uuid)
returns public.parcelas language plpgsql set search_path = '' as $$
declare
  r public.parcelas;
begin
  update public.parcelas set pago_em = null, valor_pago = null
  where id = p_parcela
  returning * into r;
  if not found then raise exception 'Parcela não encontrada.' using errcode = 'P0002'; end if;
  return r;
end $$;

-- Paga de uma vez tudo o que vence numa fatura do cartão.
create or replace function public.pagar_fatura(p_cartao uuid, p_vencimento date, p_data date default null)
returns int language plpgsql set search_path = '' as $$
declare
  v_n int;
begin
  update public.parcelas p
  set pago_em = coalesce(p_data, public.hoje()), valor_pago = p.valor
  from public.compromissos c
  where c.id = p.compromisso_id and c.cartao_id = p_cartao
    and p.vencimento = p_vencimento and p.pago_em is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Quita o que falta (antecipação): marca as parcelas em aberto como pagas.
create or replace function public.quitar_compromisso(p_compromisso uuid, p_data date default null)
returns int language plpgsql set search_path = '' as $$
declare
  c public.compromissos;
  v_n int;
begin
  select * into c from public.compromissos where id = p_compromisso;
  if not found then raise exception 'Conta não encontrada.' using errcode = 'P0002'; end if;
  if c.tipo = 'fixa' then raise exception 'Conta fixa não se quita: encerre a partir de um mês.'; end if;
  update public.parcelas set pago_em = coalesce(p_data, public.hoje()), valor_pago = valor
  where compromisso_id = p_compromisso and pago_em is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Conta fixa: para de cobrar a partir do mês de p_a_partir (padrão: mês que vem).
-- As parcelas em aberto daquele mês em diante somem; as pagas ficam.
create or replace function public.encerrar_fixa(p_compromisso uuid, p_a_partir date default null)
returns public.compromissos language plpgsql set search_path = '' as $$
declare
  c public.compromissos;
  v_fim date := public.inicio_mes(coalesce(p_a_partir, (public.hoje() + interval '1 month')::date)) - 1;
begin
  update public.compromissos set encerrado_em = v_fim
  where id = p_compromisso and tipo = 'fixa'
  returning * into c;
  if not found then raise exception 'Conta fixa não encontrada.' using errcode = 'P0002'; end if;
  delete from public.parcelas where compromisso_id = p_compromisso and pago_em is null and vencimento > v_fim;
  return c;
end $$;

-- Volta a cobrar uma conta fixa encerrada, a partir do mês atual (os meses
-- em que ficou parada não viram dívida atrasada).
create or replace function public.reativar_fixa(p_compromisso uuid)
returns public.compromissos language plpgsql set search_path = '' as $$
declare
  c public.compromissos;
  v_hoje date := public.hoje();
begin
  update public.compromissos c2
  set encerrado_em = null,
      meses_gerados = greatest(
        coalesce((select max(numero) from public.parcelas where compromisso_id = c2.id), 0),
        (extract(year from v_hoje)::int * 12 + extract(month from v_hoje)::int)
          - (extract(year from c2.primeiro_vencimento)::int * 12 + extract(month from c2.primeiro_vencimento)::int))
  where id = p_compromisso and tipo = 'fixa'
  returning * into c;
  if not found then raise exception 'Conta fixa não encontrada.' using errcode = 'P0002'; end if;
  perform public.gerar_parcelas(c.id);
  select * into c from public.compromissos where id = p_compromisso;
  return c;
end $$;

-- ---------- alterar ---------------------------------------------------------
-- Campos (jsonb, só os presentes mudam): descricao, categoria_id,
-- forma_pagamento, observacao, valor (parcelas em aberto a partir de
-- p_a_partir), dia_vencimento (idem; não vale para cartão), num_parcelas
-- (parcelada: aumenta gera as novas, diminui apaga as últimas em aberto).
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

-- ---------- permissões ------------------------------------------------------
-- funções nascem fechadas; o app só chama as liberadas abaixo
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function
  public.hoje(), public.dia_no_mes(date, int), public.inicio_mes(date), public.fim_mes(date), public.horizonte(),
  public.vencimento_fatura(int, int, date),
  public.gerar_parcelas(uuid, date), public.garantir_recorrencias(),
  public.criar_compromisso(jsonb), public.alterar_compromisso(uuid, jsonb, date),
  public.pagar_parcela(uuid, date, numeric), public.desfazer_pagamento(uuid),
  public.pagar_fatura(uuid, date, date), public.quitar_compromisso(uuid, date),
  public.encerrar_fixa(uuid, date), public.reativar_fixa(uuid)
to authenticated;
