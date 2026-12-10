# Connect Controle — Finanças pessoais

App de celular (PWA, feito para iPhone) para a pessoa controlar a vida financeira:
contas fixas, compras parceladas, financiamentos, cartão de crédito, salário,
o que vence em cada dia e o balanço do mês. Cada pessoa entra com o próprio
e-mail e só vê o que é dela.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · Supabase (Postgres + Auth + RLS) ·
Gemini (lançar por áudio) · Web Push · Vitest · Vercel (`gru1`).

> Next 16 tem mudanças de API (o middleware é `src/proxy.ts`). Antes de usar uma API do
> Next, consulte `node_modules/next/dist/docs/`.

## Modelo

```
pessoa (auth.users → perfis)
  ├─ categorias   (27 padrão copiadas no cadastro; editáveis)
  ├─ cartoes      (dia de fechamento e de vencimento)
  └─ compromissos ── parcelas
        unica      → 1 parcela (gasto à vista ou conta avulsa)
        parcelada  → N parcelas (compra parcelada, financiamento já em andamento)
        fixa       → uma por mês, sem fim (luz, aluguel, salário)
```

**Regras que moram no banco** (`supabase/migrations/`):

| Regra | Onde |
|---|---|
| Parcelas geradas sozinhas ao lançar; 1ª parcela absorve o arredondamento (1000 em 3x = 333,34 + 333,33 + 333,33) | `compromisso_completar`, `gerar_parcelas` |
| Compra no cartão cai na fatura certa (no dia do fechamento ou depois → fatura seguinte) | `vencimento_fatura` |
| Financiamento em andamento: "48x, já paguei 20" → gera da 21ª à 48ª | `parcelas_pagas_antes` |
| Conta fixa fica lançada 12 meses à frente e vai se estendendo | `garantir_recorrencias` (+ cron) |
| Pagar, desfazer, pagar a fatura inteira, quitar o resto, encerrar/reativar fixa, alterar daqui pra frente | `pagar_parcela`, `pagar_fatura`, `quitar_compromisso`, `encerrar_fixa`, `alterar_compromisso` |
| Quitou → some das próximas (situação "quitada") | `v_compromissos` |
| Resumo do mês: entradas, saídas, a pagar, atrasadas, dívida total, sobra | `resumo_mes` |
| Balanço mês a mês: dívida no fim de cada mês, quanto caiu, variação dos gastos | `balanco_mensal` |
| No que mais gasta | `gastos_por_categoria` |
| Avisos de vencimento (só servidor) | `avisos_pendentes`, `registrar_aviso` |
| Cada pessoa só vê o que é dela | RLS `user_id = auth.uid()` + chaves compostas `(user_id, id)` |

Competência: tudo conta no mês do **vencimento** (compra no cartão em 10/12 que vence 05/01 entra em janeiro).

## Pastas

```
supabase/migrations/   banco (aplicar em ordem)
supabase/tests/        testes de regras e permissões (Postgres local imitando o Supabase)
scripts/db-test.sh     roda os testes do banco      scripts/db-types.sh  gera os tipos do banco
src/lib/domain/        regras puras + testes (datas, dinheiro, simulação de parcelas, validação, IA, avisos)
src/lib/db/            leituras de cada tela (server)
src/app/actions/       server actions (sempre checam login)
src/app/api/ia/lancamento   áudio/texto → lançamentos sugeridos (Gemini)
src/app/api/cron/avisos     rotina diária: estende fixas + notificação de vencimento
public/sw.js           service worker das notificações
src/app/(app)/         telas com login: início, agenda, contas, cartoes/[id], balanco, ajustes
src/app/login          entrar / esqueci a senha       src/app/nova-senha  senha nova pelo link
src/components/        shell (abas, abertura, lançar), carteira (cartões Wallet), gráficos SVG, ui
```

## Telas

- **Início**: quanto sobra no mês (entra × sai, pago / falta / sobra), cartões empilhados como no Wallet
  (fatura aberta e fechada de cada um, pagar fatura), régua do mês dia a dia, próximos 7 dias com
  "pagar" num toque (com desfazer), gastos de hoje (inclusive no cartão), dívida total e como ela cai,
  categorias do mês. Abertura animada uma vez por sessão.
- **+ (Lançar)**: gasto/entrada, uma vez / parcelado / todo mês, cartão ou Pix/dinheiro…, categoria,
  prévia das parcelas e da fatura. Microfone: fala → Gemini entende → confere → salva.
- **Agenda**: calendário com pontinhos e as contas dia a dia. **Contas**: fixas, parceladas
  (progresso, quitar), entradas; detalhe com editar/encerrar/apagar. **Cartão**: faturas mês a mês.
- **Troca de contas** (igual Instagram): a bolinha do topo do Início abre as contas salvas no
  iPhone; "Adicionar conta" entra em outra (ex.: Pessoal e Família) sem sair da atual, e depois
  troca com um toque, sem senha. Cada conta tem e-mail e senha próprios (a esposa entra só na da
  família). "Nome desta conta" em Ajustes. O aparelho guarda o acesso das outras contas num cookie
  httpOnly (`src/lib/contas.ts`). Avisos chegam das duas, com o nome da conta, e abrem nela.
- **Balanço**: sobrou/faltou, comparação com o mês anterior, dívida que caiu, últimos meses,
  fixas × parcelas × dia a dia, categorias, maiores gastos e previsão. **Ajustes**: nome, avisos,
  cartões (com cor), categorias, tema claro/escuro, sair.

## Rodar

```bash
npm install
cp .env.example .env.local     # preencher
npm run dev
npm test                       # regras em TypeScript
npm run db:test                # banco num Postgres local (precisa do PostgreSQL 16)
npm run db:types               # atualiza src/lib/database.types.ts
```

## Banco no Supabase

Projeto **Connect_pessoal** (ref `pbltiqqvomvovfpwzggm`, São Paulo). Migrations aplicadas pela
Management API (`POST /v1/projects/{ref}/database/migrations`). Cadastro aberto **desligado**:
as contas são criadas pelo administrador.

**Criar um usuário:** Supabase → Authentication → Users → *Add user* (e-mail + senha,
*Auto Confirm*). O perfil e as categorias são criados sozinhos. Para o nome:
`update public.perfis set nome = 'Vitor' where email = 'email@dele';`
Desligar o acesso (ex.: não pagou): `update public.perfis set ativo = false where email = '...';`

## Publicar (Vercel)

1. Variáveis: as de `.env.example`.
2. Supabase → Authentication → URL Configuration: *Site URL* = endereço da Vercel; adicionar
   `https://<endereço>/auth/confirmar` nas Redirect URLs.
3. Supabase → Authentication → Email Templates → *Reset password*: link
   `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery&proximo=/nova-senha`.
4. O cron (`vercel.json`) roda todo dia às 08h de Brasília.
