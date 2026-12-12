-- "Já paguei as que venceram" também na conta com fim (parcelada lançada
-- com a 1ª parcela no passado), não só na conta fixa.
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
    else
      -- todo mês / parcelado: as que já venceram (até hoje) ficam pagas no vencimento
      update public.parcelas set pago_em = vencimento, valor_pago = valor
      where compromisso_id = c.id and vencimento <= public.hoje();
    end if;
  end if;
  select * into c from public.compromissos where id = c.id;
  return c;
end $$;
