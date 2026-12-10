-- =====================================================================
-- Connect Controle · Finanças pessoais — estrutura
--
-- Cada pessoa entra com o próprio e-mail e só enxerga o que é dela:
-- toda tabela tem user_id e RLS "user_id = auth.uid()". As chaves
-- estrangeiras compostas (user_id, id) impedem ligar uma conta à categoria
-- ou ao cartão de outra pessoa, mesmo por chamada direta à API.
--
-- Modelo:
--   compromisso = o que gera cobrança (ou recebimento):
--       unica     → um gasto/entrada só (à vista ou com vencimento)
--       parcelada → compra parcelada ou financiamento (N parcelas)
--       fixa      → conta que repete todo mês (luz, aluguel, salário)
--   parcela     = cada vencimento de um compromisso, com pago_em/valor_pago
-- =====================================================================

-- ---------- utilitários de data ---------------------------------------

-- "Hoje" no fuso de Brasília. Os testes fixam a data com set app.hoje.
create or replace function public.hoje()
returns date language sql stable set search_path = '' as $$
  select coalesce(
    nullif(current_setting('app.hoje', true), '')::date,
    (now() at time zone 'America/Sao_Paulo')::date
  )
$$;

-- Dia p_dia no mês de p_mes; se o mês não tem esse dia, o último dia do mês
-- (dia 31 em fevereiro → 28/29).
create or replace function public.dia_no_mes(p_mes date, p_dia int)
returns date language sql immutable set search_path = '' as $$
  select (date_trunc('month', p_mes)::date
          + (least(p_dia, extract(day from date_trunc('month', p_mes) + interval '1 month - 1 day')::int) - 1))
$$;

create or replace function public.inicio_mes(p date)
returns date language sql immutable set search_path = '' as $$
  select date_trunc('month', p)::date
$$;

create or replace function public.fim_mes(p date)
returns date language sql immutable set search_path = '' as $$
  select (date_trunc('month', p) + interval '1 month - 1 day')::date
$$;

-- Até onde as contas fixas já ficam lançadas: fim do mês, daqui a 12 meses.
create or replace function public.horizonte()
returns date language sql stable set search_path = '' as $$
  select public.fim_mes((public.hoje() + interval '12 months')::date)
$$;

-- ---------- perfis ------------------------------------------------------

create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  -- SaaS: plano e se o acesso está liberado
  plano text not null default 'cortesia',
  ativo boolean not null default true,
  -- avisos de vencimento
  avisos_ativos boolean not null default true,
  avisar_dias_antes int not null default 1 check (avisar_dias_antes between 0 and 7),
  whatsapp text,
  config jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

-- ---------- categorias --------------------------------------------------

-- Modelo copiado para cada pessoa no cadastro (ela pode editar as dela).
create table public.categorias_padrao (
  natureza text not null check (natureza in ('saida', 'entrada')),
  nome text not null,
  icone text not null,
  cor text not null,
  ordem int not null,
  primary key (natureza, nome)
);

insert into public.categorias_padrao (natureza, nome, icone, cor, ordem) values
  ('saida', 'Moradia',              'house',           '#b45309', 10),
  ('saida', 'Energia',              'zap',             '#eab308', 20),
  ('saida', 'Água',                 'droplet',         '#0ea5e9', 30),
  ('saida', 'Internet e telefone',  'wifi',            '#6366f1', 40),
  ('saida', 'Mercado',              'shopping-cart',   '#16a34a', 50),
  ('saida', 'Alimentação',          'utensils',        '#f97316', 60),
  ('saida', 'Combustível',          'fuel',            '#dc2626', 70),
  ('saida', 'Veículo',              'car',             '#475569', 80),
  ('saida', 'Transporte',           'bus',             '#0891b2', 90),
  ('saida', 'Saúde',                'heart-pulse',     '#e11d48', 100),
  ('saida', 'Educação',             'graduation-cap',  '#7c3aed', 110),
  ('saida', 'Lazer',                'party-popper',    '#db2777', 120),
  ('saida', 'Roupas',               'shirt',           '#a855f7', 130),
  ('saida', 'Assinaturas',          'repeat',          '#0d9488', 140),
  ('saida', 'Empréstimos',          'landmark',        '#78716c', 150),
  ('saida', 'Casa e manutenção',    'hammer',          '#92400e', 160),
  ('saida', 'Filhos',               'baby',            '#f472b6', 170),
  ('saida', 'Pets',                 'paw-print',       '#65a30d', 180),
  ('saida', 'Impostos e taxas',     'receipt',         '#57534e', 190),
  ('saida', 'Presentes',            'gift',            '#c026d3', 200),
  ('saida', 'Outros gastos',        'circle-ellipsis', '#a8a29e', 999),
  ('entrada', 'Salário',            'wallet',          '#15803d', 10),
  ('entrada', 'Pró-labore',         'briefcase',       '#047857', 20),
  ('entrada', 'Serviço extra',      'wrench',          '#0f766e', 30),
  ('entrada', 'Vendas',             'tag',             '#0369a1', 40),
  ('entrada', 'Rendimentos',        'trending-up',     '#4d7c0f', 50),
  ('entrada', 'Outras entradas',    'circle-plus',     '#65a30d', 999);

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  natureza text not null check (natureza in ('saida', 'entrada')),
  nome text not null check (length(btrim(nome)) > 0),
  icone text not null default 'tag',
  cor text not null default '#78716c',
  ordem int not null default 500,
  arquivada boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (user_id, id)
);
create unique index categorias_nome_unico on public.categorias (user_id, natureza, lower(nome));

-- ---------- cartões de crédito -------------------------------------------

create table public.cartoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(btrim(nome)) > 0),
  final text check (final ~ '^[0-9]{4}$'),
  cor text not null default '#141210',
  dia_fechamento int not null check (dia_fechamento between 1 and 31),
  dia_vencimento int not null check (dia_vencimento between 1 and 31),
  limite numeric(12,2) check (limite >= 0),
  arquivado boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (user_id, id)
);

-- ---------- compromissos --------------------------------------------------

create table public.compromissos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  natureza text not null default 'saida' check (natureza in ('saida', 'entrada')),
  tipo text not null check (tipo in ('unica', 'parcelada', 'fixa')),
  descricao text not null check (length(btrim(descricao)) > 0),
  categoria_id uuid,
  cartao_id uuid,
  forma_pagamento text check (forma_pagamento in
    ('pix', 'dinheiro', 'debito', 'credito', 'boleto', 'transferencia', 'debito_automatico', 'outro')),
  -- valor de cada parcela (na "unica", o valor do gasto; na "fixa", o valor do mês)
  valor_parcela numeric(12,2) not null check (valor_parcela >= 0),
  -- parcelada: valor total do contrato/compra (informativo; a 1ª parcela absorve o arredondamento)
  valor_total numeric(12,2) check (valor_total >= 0),
  -- parcelada: total de parcelas do contrato. unica = 1. fixa = null (sem fim)
  num_parcelas int check (num_parcelas >= 1),
  -- financiamento que já vinha sendo pago: quantas parcelas já foram antes de usar o app
  parcelas_pagas_antes int not null default 0 check (parcelas_pagas_antes >= 0),
  -- dia do gasto/da contratação
  data_compra date not null default public.hoje(),
  -- vencimento da primeira parcela lançada aqui
  primeiro_vencimento date not null,
  dia_vencimento int not null check (dia_vencimento between 1 and 31),
  -- fixa: último dia que ainda vale (cancelada a partir do mês seguinte)
  encerrado_em date,
  -- fixa: quantos meses já viraram parcela (a geração continua daqui)
  meses_gerados int not null default 0,
  observacao text,
  -- de onde veio: digitado, áudio/IA ou integração (ex.: pró-labore do sistema da empresa)
  origem text not null default 'manual' check (origem in ('manual', 'ia', 'integracao')),
  origem_ref text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, categoria_id) references public.categorias (user_id, id) on delete set null (categoria_id),
  foreign key (user_id, cartao_id) references public.cartoes (user_id, id) on delete set null (cartao_id),
  check (tipo <> 'unica' or num_parcelas = 1),
  check (tipo <> 'fixa' or num_parcelas is null),
  check (tipo <> 'parcelada' or (num_parcelas is not null and parcelas_pagas_antes < num_parcelas)),
  check (tipo = 'parcelada' or parcelas_pagas_antes = 0),
  check (natureza = 'saida' or cartao_id is null)
);
create index compromissos_user on public.compromissos (user_id, tipo);
create index compromissos_cartao on public.compromissos (cartao_id) where cartao_id is not null;
create unique index compromissos_origem_ref on public.compromissos (user_id, origem, origem_ref) where origem_ref is not null;

-- ---------- parcelas ------------------------------------------------------

create table public.parcelas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  compromisso_id uuid not null,
  numero int not null check (numero >= 1),
  vencimento date not null,
  valor numeric(12,2) not null check (valor >= 0),
  pago_em date,
  valor_pago numeric(12,2) check (valor_pago >= 0),
  observacao text,
  criado_em timestamptz not null default now(),
  unique (compromisso_id, numero),
  foreign key (user_id, compromisso_id) references public.compromissos (user_id, id) on delete cascade,
  check ((pago_em is null) = (valor_pago is null))
);
create index parcelas_vencimento on public.parcelas (user_id, vencimento);
create index parcelas_abertas on public.parcelas (user_id, vencimento) where pago_em is null;
create index parcelas_compromisso on public.parcelas (compromisso_id);

-- ---------- avisos e IA ----------------------------------------------------

-- Inscrição de notificação (Web Push) de cada aparelho.
create table public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  aparelho text,
  criado_em timestamptz not null default now()
);

-- O que já foi avisado (para não mandar o mesmo aviso duas vezes).
create table public.avisos_enviados (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  parcela_id uuid not null references public.parcelas(id) on delete cascade,
  canal text not null check (canal in ('push', 'whatsapp')),
  dia date not null,
  enviado_em timestamptz not null default now(),
  unique (parcela_id, canal, dia)
);

-- Uso da IA (áudio → lançamento): tokens e custo, como no Connect Controle.
create table public.ia_uso (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  origem text not null,
  modelo text,
  tokens_entrada int,
  tokens_saida int,
  custo_usd numeric(10,6),
  ok boolean not null default true,
  resposta jsonb,
  criado_em timestamptz not null default now()
);
create index ia_uso_user on public.ia_uso (user_id, criado_em desc);

-- ---------- atualizado_em -------------------------------------------------

create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

create trigger compromissos_atualizado before update on public.compromissos
  for each row execute function public.tocar_atualizado_em();

-- ---------- cadastro: perfil + categorias -----------------------------------

create or replace function public.novo_usuario()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome, email)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    new.email
  )
  on conflict (id) do nothing;

  insert into public.categorias (user_id, natureza, nome, icone, cor, ordem)
  select new.id, natureza, nome, icone, cor, ordem from public.categorias_padrao
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.novo_usuario();

-- ---------- RLS ------------------------------------------------------------

alter table public.perfis enable row level security;
alter table public.categorias_padrao enable row level security;
alter table public.categorias enable row level security;
alter table public.cartoes enable row level security;
alter table public.compromissos enable row level security;
alter table public.parcelas enable row level security;
alter table public.push_inscricoes enable row level security;
alter table public.avisos_enviados enable row level security;
alter table public.ia_uso enable row level security;

create policy perfil_ler on public.perfis for select to authenticated
  using (id = (select auth.uid()));
create policy perfil_editar on public.perfis for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy categorias_padrao_ler on public.categorias_padrao for select to authenticated using (true);

create policy dono on public.categorias for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono on public.cartoes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono on public.compromissos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono on public.parcelas for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono on public.push_inscricoes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono_ler on public.avisos_enviados for select to authenticated
  using (user_id = (select auth.uid()));
create policy dono_ler on public.ia_uso for select to authenticated
  using (user_id = (select auth.uid()));
create policy dono_inserir on public.ia_uso for insert to authenticated
  with check (user_id = (select auth.uid()));

-- ---------- permissões ------------------------------------------------------

-- O Supabase libera tudo para anon/authenticated por padrão: aqui cada tabela
-- recebe só o que precisa, e as próximas tabelas/views nascem fechadas.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
grant usage on schema public to authenticated, service_role;
grant select on public.categorias_padrao to authenticated;
grant select on public.perfis to authenticated;
-- plano/ativo/email só o administrador muda
grant update (nome, avisos_ativos, avisar_dias_antes, whatsapp, config) on public.perfis to authenticated;
grant select, insert, update, delete on public.categorias, public.cartoes, public.compromissos,
  public.parcelas, public.push_inscricoes to authenticated;
grant select on public.avisos_enviados to authenticated;
grant select, insert on public.ia_uso to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
