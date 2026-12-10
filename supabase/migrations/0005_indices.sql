-- Índices que cobrem as chaves estrangeiras (recomendação do Supabase).
drop index if exists public.compromissos_cartao;
create index if not exists compromissos_cartao on public.compromissos (user_id, cartao_id);
create index if not exists compromissos_categoria on public.compromissos (user_id, categoria_id);
-- (compromisso_id) já é coberto pelo unique (compromisso_id, numero)
drop index if exists public.parcelas_compromisso;
create index if not exists parcelas_dono_compromisso on public.parcelas (user_id, compromisso_id);
create index if not exists avisos_enviados_user on public.avisos_enviados (user_id);
create index if not exists push_inscricoes_user on public.push_inscricoes (user_id);
