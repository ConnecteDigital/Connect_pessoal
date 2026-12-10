-- =====================================================================
-- Avisos de vencimento (rodados pelo servidor com a service_role, num
-- agendamento diário). Nenhuma dessas funções é liberada para o app.
-- =====================================================================

-- Contas a pagar que devem ser avisadas em p_dia: as que vencem hoje e as
-- que vencem daqui a "avisar_dias_antes" dias, sem aviso já mandado no canal.
create or replace function public.avisos_pendentes(p_dia date default null, p_canal text default 'push')
returns table (
  user_id uuid, nome text, email text, whatsapp text,
  parcela_id uuid, descricao text, vencimento date, valor numeric, dias_para_vencer int
) language sql stable security definer set search_path = '' as $$
  select pf.id, pf.nome, pf.email, pf.whatsapp,
         p.id, c.descricao, p.vencimento, p.valor,
         (p.vencimento - coalesce(p_dia, public.hoje()))::int
  from public.parcelas p
  join public.compromissos c on c.id = p.compromisso_id
  join public.perfis pf on pf.id = p.user_id
  where pf.ativo and pf.avisos_ativos
    and c.natureza = 'saida' and p.pago_em is null
    and (p.vencimento = coalesce(p_dia, public.hoje())
         or p.vencimento = coalesce(p_dia, public.hoje()) + pf.avisar_dias_antes)
    and not exists (
      select 1 from public.avisos_enviados a
      where a.parcela_id = p.id and a.canal = p_canal and a.dia = coalesce(p_dia, public.hoje())
    )
  order by pf.id, p.vencimento
$$;

create or replace function public.registrar_aviso(p_parcela uuid, p_canal text, p_dia date default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.avisos_enviados (user_id, parcela_id, canal, dia)
  select p.user_id, p.id, p_canal, coalesce(p_dia, public.hoje()) from public.parcelas p where p.id = p_parcela
  on conflict (parcela_id, canal, dia) do nothing
$$;

-- Estende as contas fixas de todo mundo (para quem não abre o app há meses).
create or replace function public.garantir_recorrencias_todos()
returns int language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_total int := 0;
begin
  for r in
    select c.id from public.compromissos c
    where c.tipo = 'fixa'
      and public.dia_no_mes((c.primeiro_vencimento + make_interval(months => c.meses_gerados))::date, c.dia_vencimento)
          <= least(coalesce(c.encerrado_em, 'infinity'::date), public.horizonte())
  loop
    v_total := v_total + public.gerar_parcelas(r.id);
  end loop;
  return v_total;
end $$;

revoke execute on function public.avisos_pendentes(date, text), public.registrar_aviso(uuid, text, date),
  public.garantir_recorrencias_todos() from public, anon, authenticated;
grant execute on function public.avisos_pendentes(date, text), public.registrar_aviso(uuid, text, date),
  public.garantir_recorrencias_todos() to service_role;
