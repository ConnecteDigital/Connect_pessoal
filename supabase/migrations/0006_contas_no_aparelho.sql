-- Várias contas no mesmo aparelho (troca de conta igual Instagram):
-- o mesmo iPhone pode receber avisos de mais de uma conta.
alter table public.push_inscricoes drop constraint if exists push_inscricoes_endpoint_key;
alter table public.push_inscricoes add constraint push_inscricoes_usuario_endpoint unique (user_id, endpoint);
-- o unique (user_id, endpoint) já cobre a chave estrangeira
drop index if exists public.push_inscricoes_user;
