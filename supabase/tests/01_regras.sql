-- Testes das regras do banco (rodados por scripts/db-test.sh).
-- "Hoje" fixo em 10/12/2026. Cada bloco falha com exception se a regra quebrar.

set app.hoje = '2026-12-10';

create or replace function pg_temp.como(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false);
  execute 'set role authenticated';
end $$;

create or replace function pg_temp.check(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'FALHOU: %', msg; end if;
end $$;

create or replace function pg_temp.falha(sql text, msg text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    return;
  end;
  raise exception 'FALHOU (deveria ter dado erro): %', msg;
end $$;

-- ---------- utilitários de data -------------------------------------------
select pg_temp.check(public.dia_no_mes('2027-02-10', 31) = '2027-02-28', 'dia 31 em fevereiro = 28');
select pg_temp.check(public.dia_no_mes('2028-02-10', 31) = '2028-02-29', 'ano bissexto');
select pg_temp.check(public.horizonte() = '2027-12-31', 'horizonte = fim do mês daqui a 12 meses');
-- cartão fecha 25, vence 5
select pg_temp.check(public.vencimento_fatura(25, 5, '2026-12-10') = '2027-01-05', 'compra antes do fechamento → vence mês que vem');
select pg_temp.check(public.vencimento_fatura(25, 5, '2026-12-25') = '2027-02-05', 'compra no dia do fechamento → fatura seguinte');
select pg_temp.check(public.vencimento_fatura(25, 5, '2026-12-26') = '2027-02-05', 'compra depois do fechamento → fatura seguinte');
-- cartão fecha 3, vence 10 (vence no mesmo mês do fechamento)
select pg_temp.check(public.vencimento_fatura(3, 10, '2026-12-02') = '2026-12-10', 'fecha 3 vence 10: compra dia 2 → dia 10');
select pg_temp.check(public.vencimento_fatura(3, 10, '2026-12-03') = '2027-01-10', 'fecha 3 vence 10: compra dia 3 → mês seguinte');

-- ---------- cadastro -------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'vitor@x', '{"nome": "Vitor"}'),
  ('00000000-0000-0000-0000-00000000000b', 'marcos@x', '{}');

select pg_temp.check((select nome from public.perfis where email = 'vitor@x') = 'Vitor', 'perfil com nome');
select pg_temp.check((select nome from public.perfis where email = 'marcos@x') = 'marcos', 'perfil sem nome usa o e-mail');
select pg_temp.check((select count(*) from public.categorias where user_id = '00000000-0000-0000-0000-00000000000a') = 27, '27 categorias copiadas');

-- ---------- Vitor lança as contas ------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-00000000000a');

insert into public.cartoes (nome, dia_fechamento, dia_vencimento, final) values ('Nubank', 25, 5, '1234');

do $$
declare
  c public.compromissos;
  cat_sal uuid := (select id from public.categorias where nome = 'Salário');
  cat_luz uuid := (select id from public.categorias where nome = 'Energia');
  cat_vei uuid := (select id from public.categorias where nome = 'Veículo');
  cat_casa uuid := (select id from public.categorias where nome = 'Casa e manutenção');
  cat_merc uuid := (select id from public.categorias where nome = 'Mercado');
  v_cartao uuid := (select id from public.cartoes where nome = 'Nubank');
begin
  -- salário: entrada fixa todo dia 5
  c := public.criar_compromisso(jsonb_build_object('natureza', 'entrada', 'tipo', 'fixa', 'descricao', 'Salário',
        'valor', 5000, 'categoria_id', cat_sal, 'primeiro_vencimento', '2026-12-05'));
  perform pg_temp.check(c.meses_gerados = 13, 'salário: dez/26 a dez/27 = 13 meses');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = c.id) = 13, 'salário: 13 parcelas');

  -- luz: fixa dia 15 (primeiro vencimento calculado: 15/12)
  c := public.criar_compromisso(jsonb_build_object('tipo', 'fixa', 'descricao', 'Conta de luz', 'valor', 180,
        'categoria_id', cat_luz, 'dia_vencimento', 15));
  perform pg_temp.check(c.primeiro_vencimento = '2026-12-15', 'luz: primeiro vencimento 15/12');
  perform pg_temp.check((select max(vencimento) from public.parcelas where compromisso_id = c.id) = '2027-12-15', 'luz: até dez/27');

  -- financiamento do carro: 48x de 1.500, já pagou 20, a 21ª vence 05/12
  c := public.criar_compromisso(jsonb_build_object('tipo', 'parcelada', 'descricao', 'Financiamento do carro',
        'valor', 1500, 'num_parcelas', 48, 'parcelas_pagas_antes', 20, 'data_compra', '2025-04-01',
        'primeiro_vencimento', '2026-12-05', 'categoria_id', cat_vei, 'forma_pagamento', 'boleto'));
  perform pg_temp.check(c.valor_total = 72000, 'carro: total 72.000');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = c.id) = 28, 'carro: faltam 28 parcelas');
  perform pg_temp.check((select min(numero) from public.parcelas where compromisso_id = c.id) = 21, 'carro: começa na 21ª');
  perform pg_temp.check((select max(vencimento) from public.parcelas where compromisso_id = c.id) = '2029-03-05', 'carro: termina em mar/2029');

  -- geladeira no cartão: 2.400 em 10x, comprada hoje (10/12) → 1ª em 05/01
  c := public.criar_compromisso(jsonb_build_object('tipo', 'parcelada', 'descricao', 'Geladeira',
        'valor_total', 2400, 'num_parcelas', 10, 'cartao_id', v_cartao, 'categoria_id', cat_casa));
  perform pg_temp.check(c.forma_pagamento = 'credito' and c.dia_vencimento = 5, 'cartão: crédito, dia 5');
  perform pg_temp.check(c.primeiro_vencimento = '2027-01-05', 'geladeira: 1ª parcela na fatura de 05/01');
  perform pg_temp.check((select bool_and(valor = 240) from public.parcelas where compromisso_id = c.id), 'geladeira: 10x 240');
  perform pg_temp.check((select max(vencimento) from public.parcelas where compromisso_id = c.id) = '2027-10-05', 'geladeira: última em out/27');

  -- compra de 1.000 em 3x no boleto, dia 20: arredondamento na 1ª
  c := public.criar_compromisso(jsonb_build_object('tipo', 'parcelada', 'descricao', 'Sofá',
        'valor_total', 1000, 'num_parcelas', 3, 'dia_vencimento', 20, 'categoria_id', cat_casa));
  perform pg_temp.check(c.valor_parcela = 333.33, 'sofá: parcela 333,33');
  perform pg_temp.check((select array_agg(valor order by numero) from public.parcelas where compromisso_id = c.id)
                        = array[333.34, 333.33, 333.33]::numeric[], 'sofá: 333,34 + 333,33 + 333,33');
  perform pg_temp.check((select sum(valor) from public.parcelas where compromisso_id = c.id) = 1000, 'sofá: soma 1.000');

  -- gasto à vista, já pago
  c := public.criar_compromisso(jsonb_build_object('descricao', 'Mercado do mês', 'valor', 350.50,
        'categoria_id', cat_merc, 'forma_pagamento', 'pix', 'pago', true));
  perform pg_temp.check(c.tipo = 'unica', 'padrão: gasto único');
  perform pg_temp.check((select pago_em = '2026-12-10' and valor_pago = 350.50 from public.parcelas where compromisso_id = c.id),
                        'à vista: já pago hoje');
end $$;

-- validações
select pg_temp.falha($$ select public.criar_compromisso('{"tipo":"parcelada","descricao":"x","valor":10}') $$, 'parcelada sem nº de parcelas');
select pg_temp.falha($$ select public.criar_compromisso('{"descricao":"x"}') $$, 'sem valor');
select pg_temp.falha($$ select public.criar_compromisso('{"descricao":"  ","valor":10}') $$, 'sem descrição');
select pg_temp.falha($$ select public.criar_compromisso('{"tipo":"parcelada","descricao":"x","valor":10,"num_parcelas":3,"parcelas_pagas_antes":3}') $$, 'pagas antes >= total');

-- ---------- resumo do mês: antes de pagar o carro, ele está atrasado -----------
do $$
declare r jsonb := public.resumo_mes();
begin
  perform pg_temp.check((r ->> 'atrasadas_qtd')::int = 1 and (r ->> 'atrasadas_valor')::numeric = 1500, 'carro 05/12 atrasado');
end $$;

select public.pagar_parcela((select id from public.v_parcelas where descricao = 'Financiamento do carro' and numero = 21));
select public.pagar_parcela((select id from public.v_parcelas where descricao = 'Salário' and vencimento = '2026-12-05'));

do $$
declare r jsonb := public.resumo_mes();
begin
  perform pg_temp.check((r ->> 'atrasadas_qtd')::int = 0, 'nada atrasado depois de pagar');
  perform pg_temp.check((r ->> 'entradas_previstas')::numeric = 5000, 'entradas dez: 5.000');
  perform pg_temp.check((r ->> 'entradas_recebidas')::numeric = 5000, 'recebido dez: 5.000');
  perform pg_temp.check((r ->> 'saidas_previstas')::numeric = 2363.84, 'saídas dez: 180 + 1500 + 333,34 + 350,50');
  perform pg_temp.check((r ->> 'saidas_pagas')::numeric = 1850.50, 'pagas dez: carro + mercado');
  perform pg_temp.check((r ->> 'saidas_a_pagar')::numeric = 513.34, 'a pagar dez: luz + sofá');
  perform pg_temp.check((r ->> 'fixas_do_mes')::numeric = 180, 'fixas dez');
  perform pg_temp.check((r ->> 'parcelas_do_mes')::numeric = 1833.34, 'parcelas dez');
  perform pg_temp.check((r ->> 'avulsos_do_mes')::numeric = 350.50, 'avulsos dez');
  perform pg_temp.check((r ->> 'divida_total')::numeric = 43900, 'dívida: 27×1500 + 2400 + 1000');
  perform pg_temp.check((r ->> 'divida_parcelas')::int = 40, 'dívida: 40 parcelas');
  perform pg_temp.check((r ->> 'saldo_previsto')::numeric = 2636.16, 'saldo previsto dez');
  perform pg_temp.check((r ->> 'proximos_7_dias_valor')::numeric = 180, 'próximos 7 dias: luz 15/12');
end $$;

-- ---------- balanço: dívida caindo mês a mês ----------------------------------
do $$
declare d record; j record;
begin
  select * into d from public.balanco_mensal('2027-01-01', 2) where mes = '2026-12-01';
  select * into j from public.balanco_mensal('2027-01-01', 2) where mes = '2027-01-01';
  perform pg_temp.check((select count(*) from public.balanco_mensal('2027-01-01', 2)) = 2, 'balanço: 2 meses');
  perform pg_temp.check(d.divida_fim_mes = 43566.66, 'dívida fim dez: 40500 + 2400 + 666,66 (got ' || d.divida_fim_mes || ')');
  perform pg_temp.check(d.reducao_divida = -1566.66, 'dez: dívida subiu (compras novas)');
  perform pg_temp.check(j.divida_fim_mes = 41493.33, 'dívida fim jan (got ' || j.divida_fim_mes || ')');
  perform pg_temp.check(j.reducao_divida = 2073.33, 'jan: dívida caiu 2.073,33');
  perform pg_temp.check(j.saidas = 2253.33, 'saídas jan: 180 + 1500 + 240 + 333,33');
  perform pg_temp.check(j.variacao_saidas = -110.51, 'jan gastou 110,51 a menos');
  perform pg_temp.check(d.entradas = 5000 and d.saldo = 2636.16, 'dez: entradas e saldo');
end $$;

-- ---------- gastos por categoria ------------------------------------------------
do $$
declare g record;
begin
  select * into g from public.gastos_por_categoria('2026-12-01', '2026-12-31') limit 1;
  perform pg_temp.check(g.categoria = 'Veículo' and g.total = 1500, 'maior gasto de dez: Veículo');
  perform pg_temp.check((select count(*) from public.gastos_por_categoria('2026-12-01', '2026-12-31')) = 4, '4 categorias em dez');
  perform pg_temp.check((select sum(percentual) from public.gastos_por_categoria('2026-12-01', '2026-12-31')) between 99.9 and 100.1, 'percentuais somam 100');
end $$;

-- ---------- fatura do cartão ------------------------------------------------------
select public.criar_compromisso(jsonb_build_object('tipo', 'parcelada', 'descricao', 'Fone', 'valor_total', 300,
  'num_parcelas', 3, 'data_compra', '2026-12-12', 'cartao_id', (select id from public.cartoes where nome = 'Nubank')));

do $$
declare f record;
begin
  select * into f from public.v_faturas where vencimento = '2027-01-05';
  perform pg_temp.check(f.total = 340 and f.itens = 2 and not f.paga, 'fatura jan: geladeira 240 + fone 100');
  perform pg_temp.check(f.fechamento = '2026-12-25', 'fatura jan fecha 25/12');
  perform pg_temp.check(public.pagar_fatura(f.cartao_id, f.vencimento) = 2, 'pagou a fatura: 2 parcelas');
  perform pg_temp.check((select paga from public.v_faturas where vencimento = '2027-01-05'), 'fatura jan paga');
end $$;

-- ---------- desfazer pagamento ---------------------------------------------------------
do $$
declare p public.parcelas;
begin
  p := public.pagar_parcela((select id from public.v_parcelas where descricao = 'Conta de luz' and vencimento = '2026-12-15'), '2026-12-14', 212.40);
  perform pg_temp.check(p.valor_pago = 212.40 and p.valor = 180, 'luz paga com valor real');
  perform pg_temp.check((select valor_efetivo from public.v_parcelas where id = p.id) = 212.40, 'valor efetivo = pago');
  p := public.desfazer_pagamento(p.id);
  perform pg_temp.check(p.pago_em is null and p.valor_pago is null, 'pagamento desfeito');
end $$;

-- ---------- quitar: some das próximas -------------------------------------------------
do $$
declare v uuid := (select id from public.compromissos where descricao = 'Geladeira');
begin
  perform pg_temp.check(public.quitar_compromisso(v) = 9, 'quitou as 9 restantes');
  perform pg_temp.check((select situacao from public.v_compromissos where id = v) = 'quitada', 'geladeira quitada');
  perform pg_temp.check((select parcelas_abertas = 0 and valor_aberto = 0 from public.v_compromissos where id = v), 'nada em aberto');
end $$;

select pg_temp.check((select situacao = 'ativa' and parcelas_pagas = 21 and parcelas_abertas = 27 and termina_em = '2029-03-05'
                      from public.v_compromissos where descricao = 'Financiamento do carro'), 'carro: 21 pagas, 27 abertas, termina mar/29');
select pg_temp.falha($$ select public.quitar_compromisso((select id from public.compromissos where descricao = 'Conta de luz')) $$, 'fixa não se quita');

-- ---------- alterar ------------------------------------------------------------------
do $$
declare v uuid := (select id from public.compromissos where descricao = 'Conta de luz');
        s uuid := (select id from public.compromissos where descricao = 'Sofá');
begin
  perform public.alterar_compromisso(v, '{"valor": 200}', '2027-01-01');
  perform pg_temp.check((select valor from public.parcelas where compromisso_id = v and vencimento = '2026-12-15') = 180, 'luz dez continua 180');
  perform pg_temp.check((select bool_and(valor = 200) from public.parcelas where compromisso_id = v and vencimento >= '2027-01-01'), 'luz jan+ = 200');

  perform public.alterar_compromisso(v, '{"dia_vencimento": 20, "descricao": "Luz (Light)"}');
  perform pg_temp.check((select bool_and(extract(day from vencimento) = 20) from public.parcelas where compromisso_id = v), 'luz passou pro dia 20');
  perform pg_temp.check((select descricao from public.compromissos where id = v) = 'Luz (Light)', 'descrição mudou');

  perform public.alterar_compromisso(s, '{"num_parcelas": 4}');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = s) = 4, 'sofá: 4 parcelas');
  perform pg_temp.check((select vencimento from public.parcelas where compromisso_id = s and numero = 4) = '2027-03-20', 'sofá: 4ª em mar/27');
  perform public.alterar_compromisso(s, '{"num_parcelas": 2}');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = s) = 2, 'sofá: voltou pra 2');
end $$;

-- ---------- encerrar e reativar conta fixa -------------------------------------------------
do $$
declare v uuid := (select id from public.compromissos where descricao = 'Luz (Light)');
begin
  perform public.encerrar_fixa(v, '2027-03-01');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = v) = 3, 'luz: só dez, jan, fev');
  perform public.garantir_recorrencias();
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = v) = 3, 'encerrada não volta a gerar');
  perform pg_temp.check((select termina_em from public.v_compromissos where id = v) = '2027-02-28', 'termina em fev');
  perform public.reativar_fixa(v);
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = v) = 13, 'reativada: volta até dez/27');
end $$;

-- ---------- o tempo passa: contas fixas se estendem sozinhas -----------------------------------
set app.hoje = '2027-06-10';
select public.resumo_mes();
select pg_temp.check((select max(vencimento) from public.parcelas p join public.compromissos c on c.id = p.compromisso_id
                      where c.descricao = 'Salário') = '2028-06-05', 'salário estendido até jun/28');
set app.hoje = '2026-12-10';

-- ---------- excluir categoria não apaga a conta ---------------------------------------------
do $$
begin
  delete from public.categorias where nome = 'Mercado';
  perform pg_temp.check((select categoria_id is null from public.compromissos where descricao = 'Mercado do mês'), 'conta fica sem categoria');
  perform pg_temp.check((select categoria from public.gastos_por_categoria('2026-12-01', '2026-12-31') where total = 350.50) = 'Sem categoria',
                        'aparece como "Sem categoria"');
end $$;

-- ---------- perfil: pode mudar avisos, não pode mudar o plano --------------------------------
update public.perfis set avisar_dias_antes = 2, whatsapp = '21999990000';
select pg_temp.check((select avisar_dias_antes from public.perfis) = 2, 'muda os avisos');
select pg_temp.falha($$ update public.perfis set plano = 'premium' $$, 'não muda o próprio plano');
select pg_temp.falha($$ select * from public.avisos_pendentes() $$, 'avisos só pelo servidor');

-- ---------- isolamento: o Marcos não vê nem mexe em nada do Vitor ---------------------------------
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');

select pg_temp.check((select count(*) from public.compromissos) = 0, 'Marcos não vê compromissos do Vitor');
select pg_temp.check((select count(*) from public.parcelas) = 0, 'nem parcelas');
select pg_temp.check((select count(*) from public.v_parcelas) = 0, 'nem pela view');
select pg_temp.check((select count(*) from public.cartoes) = 0, 'nem cartões');
select pg_temp.check((select count(*) from public.perfis) = 1, 'só o próprio perfil');
select pg_temp.check((select count(*) from public.categorias) = 27, 'só as próprias categorias');
select pg_temp.check((public.resumo_mes() ->> 'divida_total')::numeric = 0, 'resumo zerado');

do $$
declare
  v_parc uuid; v_cat uuid; v_comp uuid;
begin
  reset role;
  v_parc := (select id from public.parcelas where user_id = '00000000-0000-0000-0000-00000000000a' limit 1);
  v_cat := (select id from public.categorias where user_id = '00000000-0000-0000-0000-00000000000a' limit 1);
  v_comp := (select id from public.compromissos where user_id = '00000000-0000-0000-0000-00000000000a' limit 1);
  perform pg_temp.como('00000000-0000-0000-0000-00000000000b');

  perform pg_temp.falha(format('select public.pagar_parcela(%L)', v_parc), 'pagar parcela do outro');
  perform pg_temp.falha(format('select public.alterar_compromisso(%L, ''{"valor": 1}'')', v_comp), 'alterar conta do outro');
  perform pg_temp.falha(format('select public.criar_compromisso(''{"descricao":"x","valor":1,"categoria_id":"%s"}'')', v_cat),
                        'usar categoria do outro');
  perform pg_temp.falha(format('insert into public.parcelas (compromisso_id, numero, vencimento, valor) values (%L, 99, current_date, 1)', v_comp),
                        'pendurar parcela em conta do outro');
  perform pg_temp.falha(format('insert into public.parcelas (user_id, compromisso_id, numero, vencimento, valor) values (%L, %L, 99, current_date, 1)',
                        '00000000-0000-0000-0000-00000000000a', v_comp), 'gravar como se fosse o outro');
  delete from public.compromissos where id = v_comp;
  update public.parcelas set valor = 0 where id = v_parc;
  reset role;
  perform pg_temp.check((select count(*) from public.compromissos where id = v_comp) = 1, 'não apaga conta do outro');
  perform pg_temp.check((select valor from public.parcelas where id = v_parc) > 0, 'não altera parcela do outro');
end $$;

-- ---------- anônimo não acessa nada ------------------------------------------------------
reset role;
set role anon;
select pg_temp.falha($$ select * from public.compromissos $$, 'anon não lê tabela');
select pg_temp.falha($$ select public.resumo_mes() $$, 'anon não chama função');
reset role;

-- ---------- avisos (servidor) ------------------------------------------------------------
-- Vitor avisa 2 dias antes. Em 18/12: luz vence 20/12 (2 dias) → 1 aviso.
set role service_role;
do $$
declare n int;
begin
  n := (select count(*) from public.avisos_pendentes('2026-12-18') where email = 'vitor@x');
  perform pg_temp.check(n = 2, 'avisos 18/12: luz 20/12 e sofá 20/12 (got ' || n || ')');
  perform public.registrar_aviso(parcela_id, 'push', '2026-12-18') from public.avisos_pendentes('2026-12-18');
  perform pg_temp.check((select count(*) from public.avisos_pendentes('2026-12-18')) = 0, 'não avisa duas vezes');
  perform pg_temp.check((select count(*) from public.avisos_pendentes('2026-12-18', 'whatsapp')) = 2, 'canal whatsapp separado');
end $$;
reset role;

-- ---------- permissões finas (o Supabase libera tudo por padrão) -----------------------------
select pg_temp.check(not has_table_privilege('authenticated', 'public.perfis', 'insert'), 'app não cria perfil');
select pg_temp.check(not has_column_privilege('authenticated', 'public.perfis', 'plano', 'update'), 'app não muda plano');
select pg_temp.check(not has_column_privilege('authenticated', 'public.perfis', 'ativo', 'update'), 'app não muda ativo');
select pg_temp.check(not has_table_privilege('authenticated', 'public.avisos_enviados', 'insert'), 'app não grava aviso');
select pg_temp.check(not has_table_privilege('authenticated', 'public.ia_uso', 'update'), 'app não altera uso da IA');
select pg_temp.check(not has_table_privilege('authenticated', 'public.v_parcelas', 'insert'), 'view só leitura');
select pg_temp.check(not has_table_privilege('anon', 'public.v_parcelas', 'select'), 'anon não lê view');
select pg_temp.check(not has_function_privilege('anon', 'public.criar_compromisso(jsonb)', 'execute'), 'anon não lança');
select pg_temp.check(not has_function_privilege('authenticated', 'public.avisos_pendentes(date, text)', 'execute'), 'app não lê avisos de todos');
select pg_temp.check(not has_function_privilege('authenticated', 'public.garantir_recorrencias_todos()', 'execute'), 'app não gera de todos');
select pg_temp.check(not has_function_privilege('authenticated', 'public.novo_usuario()', 'execute'), 'trigger de cadastro fechado');

-- ---------- mesmo iPhone com duas contas (troca de conta) ---------------------------------------
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into public.push_inscricoes (endpoint, p256dh, auth) values ('https://push.apple.com/aparelho-1', 'k', 'a');
select pg_temp.falha($$ insert into public.push_inscricoes (endpoint, p256dh, auth) values ('https://push.apple.com/aparelho-1', 'k', 'a') $$, 'mesmo aparelho 2x na mesma conta');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
insert into public.push_inscricoes (endpoint, p256dh, auth) values ('https://push.apple.com/aparelho-1', 'k', 'a');
select pg_temp.check((select count(*) from public.push_inscricoes) = 1, 'Marcos só vê a inscrição dele');
delete from public.push_inscricoes where endpoint = 'https://push.apple.com/aparelho-1';
reset role;
select pg_temp.check((select count(*) from public.push_inscricoes where endpoint = 'https://push.apple.com/aparelho-1') = 1, 'apagar a do Marcos não apaga a do Vitor');

-- ---------- entradas por conta (CNPJ) ------------------------------------------------------------
reset role;
set app.hoje = '2026-12-10';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into public.contas_recebimento (nome, banco, documento, limite_mensal, ordem)
values ('Empresa A', 'Inter', '12345678000190', 15000, 1), ('Empresa B', 'Itaú', null, 15000, 2);
select pg_temp.falha($$ insert into public.contas_recebimento (nome, documento) values ('Ruim', '123') $$, 'CNPJ com número errado');
select pg_temp.falha($$ insert into public.contas_recebimento (nome) values ('empresa a') $$, 'nome repetido');
do $$
declare
  a uuid := (select id from public.contas_recebimento where nome = 'Empresa A');
  c public.compromissos;
begin
  c := public.criar_compromisso(jsonb_build_object('natureza', 'entrada', 'descricao', 'Pix cliente', 'valor', 9000,
         'data_compra', '2026-12-05', 'conta_recebimento_id', a, 'pago', true));
  perform pg_temp.check(c.conta_recebimento_id = a, 'entrada guarda a conta');
  perform pg_temp.check((select conta_recebimento from public.v_parcelas where compromisso_id = c.id) = 'Empresa A', 'view mostra a conta');
  perform pg_temp.check((select conta_recebimento from public.v_compromissos where id = c.id) = 'Empresa A', 'v_compromissos mostra a conta');
  perform pg_temp.check((select pago_em from public.parcelas where compromisso_id = c.id) = '2026-12-05', 'entrada recebida');
  -- trocar de conta
  c := public.alterar_compromisso(c.id, jsonb_build_object('conta_recebimento_id', (select id from public.contas_recebimento where nome = 'Empresa B')));
  perform pg_temp.check((select nome from public.contas_recebimento where id = c.conta_recebimento_id) = 'Empresa B', 'troca a conta da entrada');
  c := public.alterar_compromisso(c.id, '{"conta_recebimento_id": ""}');
  perform pg_temp.check(c.conta_recebimento_id is null, 'tira a conta');
end $$;
-- gasto não vai para conta de recebimento
select pg_temp.falha($$ select public.criar_compromisso(jsonb_build_object('descricao', 'x', 'valor', 10,
  'conta_recebimento_id', (select id from public.contas_recebimento where nome = 'Empresa A'))) $$, 'gasto com conta de recebimento');
reset role;
-- Marcos não usa a conta do Vitor
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.contas_recebimento) = 0, 'Marcos não vê as contas do Vitor');
reset role;
select set_config('teste.conta_a', (select id::text from public.contas_recebimento where nome = 'Empresa A'), false);
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.falha(format($$ select public.criar_compromisso(jsonb_build_object('natureza', 'entrada', 'descricao', 'x', 'valor', 10, 'conta_recebimento_id', %L)) $$,
  current_setting('teste.conta_a')), 'usar conta de outra pessoa');
reset role;

-- ---------- conta fixa nova que já venceu este mês: "já paguei" ------------------------------------
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$
declare c public.compromissos;
begin
  c := public.criar_compromisso('{"tipo": "fixa", "descricao": "Internet", "valor": 100, "primeiro_vencimento": "2026-12-01", "pago": true}');
  perform pg_temp.check((select pago_em from public.parcelas where compromisso_id = c.id and numero = 1) = '2026-12-01', 'a de dezembro (venceu dia 1) fica paga');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = c.id and pago_em is not null) = 1, 'as próximas continuam em aberto');
  c := public.criar_compromisso('{"tipo": "fixa", "descricao": "Celular", "valor": 50, "primeiro_vencimento": "2026-12-01"}');
  perform pg_temp.check((select situacao from public.v_parcelas where compromisso_id = c.id and numero = 1) = 'atrasada', 'sem "pago" fica atrasada');
  -- pagar várias de uma vez, no dia de cada vencimento
  perform pg_temp.check(public.pagar_parcelas(array(select id from public.parcelas where compromisso_id = c.id and numero = 1), true) = 1, 'paga as atrasadas');
  perform pg_temp.check((select pago_em from public.parcelas where compromisso_id = c.id and numero = 1) = '2026-12-01', 'pagas no vencimento');
end $$;
reset role;
-- Vitor não paga parcela do Marcos
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.check(public.pagar_parcelas(array(select id from public.parcelas), false) >= 0, 'roda só no que é dele');
reset role;
select pg_temp.check((select count(*) from public.parcelas p join public.compromissos c on c.id = p.compromisso_id
  where c.descricao = 'Celular' and p.numero = 2 and p.pago_em is null) = 1, 'parcela do Marcos continua em aberto');

-- ---------- fixa com fim vira parcelada --------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$
declare c public.compromissos;
begin
  c := public.criar_compromisso('{"tipo": "fixa", "descricao": "Prestação carro", "valor": 1000, "primeiro_vencimento": "2026-12-15"}');
  perform public.pagar_parcela((select id from public.parcelas where compromisso_id = c.id and numero = 1));
  c := public.fixa_para_parcelada(c.id, 26);  -- dez/26 a jan/29
  perform pg_temp.check(c.tipo = 'parcelada' and c.num_parcelas = 26, 'vira parcelada em 26x');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = c.id) = 26, 'gera todas as 26');
  perform pg_temp.check((select max(vencimento) from public.parcelas where compromisso_id = c.id) = '2029-01-15', 'última em jan/2029');
  perform pg_temp.check((select pago_em is not null from public.parcelas where compromisso_id = c.id and numero = 1), 'a paga continua paga');
  perform pg_temp.check((select valor_total from public.compromissos where id = c.id) = 26000, 'total do contrato');
  perform pg_temp.check((select situacao from public.v_compromissos where id = c.id) = 'ativa', 'continua ativa');
  -- fim antes do que já foi gerado: apaga as sobras em aberto
  c := public.criar_compromisso('{"tipo": "fixa", "descricao": "Consórcio", "valor": 400, "primeiro_vencimento": "2026-12-15"}');
  c := public.fixa_para_parcelada(c.id, 3);
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = c.id) = 3, 'encurta para 3');
end $$;
select pg_temp.falha($$ select public.fixa_para_parcelada((select id from public.compromissos where descricao = 'Prestação carro'), 10) $$, 'já é parcelada');
reset role;

-- ---------- parcelado com a 1ª no passado: "já paguei as que venceram" ------------------------------
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$
declare c public.compromissos;
begin
  c := public.criar_compromisso('{"tipo": "parcelada", "descricao": "Moto", "valor": 500, "num_parcelas": 48, "primeiro_vencimento": "2026-10-05", "pago": true}');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = c.id and pago_em is not null) = 3, 'out, nov e dez pagas');
  perform pg_temp.check((select count(*) from public.parcelas where compromisso_id = c.id) = 48, '48 parcelas');
end $$;
reset role;
