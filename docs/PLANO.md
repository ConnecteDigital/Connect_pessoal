# Connect Controle — Finanças Pessoais (plano)

App de **gestão financeira pessoal**, feito para celular (iPhone), para os donos dos apps de
refrigeração (Eletromark e Rodrigues) e, depois, para vender a outras pessoas.

> Status: **back-end e telas prontos**. Próximo: publicar na Vercel e ligar Gemini + avisos. Detalhes técnicos no README.

## Decisões já tomadas

- **Nome/visual:** "Connect Controle", mesma identidade do sistema da desentupidora
  (repo `Connect_Controle`, `src/app/globals.css`): fundo quente, folhas brancas
  arredondadas, laranja `#f97316` só na ação, "tinta" preta, Funnel Display + Funnel Sans,
  tema claro/escuro. Adaptado para celular: barra de navegação embaixo.
- **Um projeto Supabase, um banco.** Cada usuário entra com o **próprio e-mail**; os dados são
  isolados por usuário via **RLS** (um nunca vê o do outro). Pensado como SaaS: qualquer pessoa
  nova é só mais um login.
- **Só vida pessoal** por enquanto. Integração com o sistema de refrigeração (pró-labore entrando
  automático) é **fase posterior** — o banco já fica preparado para receber entradas de fora.
- **Celulares: todos iPhone.** O app é um **PWA** (Safari → Compartilhar → "Adicionar à Tela de
  Início"). Notificação push no iPhone só funciona assim, iOS 16.4+.
- **IA:** Gemini para **lançar por áudio** (mesma tecnologia de `Connect_Controle/src/lib/gemini.ts`).
  Claude pode ser usado depois para o resumo/análise do mês.
- **Avisos:** fase 1 = notificação push do app. Fase 2 = WhatsApp (API oficial da Meta, número
  já conciliado do usuário; precisa de template aprovado, custo por mensagem).

## Stack (igual ao Connect Controle)

Next.js 16 (App Router — ler `node_modules/next/dist/docs/`, middleware é `src/proxy.ts`) ·
React 19 · TypeScript · Tailwind 4 · Supabase (Postgres + Auth + RLS) · Recharts · date-fns ·
lucide-react · motion · Vitest · Vercel (região `gru1`), Supabase em `sa-east-1`.

## O que o cliente pediu (áudio do Vitor)

- Cadastrar conta com **categoria** (luz, água…), **valor** (geralmente fixo) e **vencimento**.
- Registrar **novo gasto**: o que foi, valor, se **parcelou e em quantas vezes** — o app calcula
  as parcelas e por quantos meses vai pagar.
- **Financiamento** (ex.: carro): valor da parcela, quantas parcelas, até quando.
- Tudo **organizado por dia**: "dia X tem essa conta e aquela".
- Marcar como **paga**; quando termina de pagar, **some** (não aparece no mês seguinte).
- **Total da dívida** e **total mensal**.
- **Balanço mensal**: quanto devia no mês passado, quanto deve no próximo, quanto a dívida
  reduziu, quanto economizou, **no que mais gasta**.
- Informar o **salário** (renda).

## Telas (v1)

1. **Início** — renda do mês, quanto já saiu, **quanto sobra**, contas de hoje/semana,
   dívida total e parcela mensal total.
2. **Agenda** — calendário/lista por dia de vencimento; atrasadas em destaque; tocar = pagar.
3. **Contas** — fixas (recorrentes), parceladas/financiamentos (faltam N, termina em mês/ano),
   quitadas.
4. **Lançar** (botão central) — gasto à vista, gasto parcelado, conta fixa, entrada; por
   digitação ou **áudio (Gemini)**.
5. **Balanço/Relatórios** — mês a mês: dívida mês passado × próximo, redução, economia, gasto por
   categoria (gráfico), maiores gastos.
6. **Ajustes** — renda/salário, categorias, tema, notificações, sair.

## Modelo de dados (rascunho)

- `perfis` (usuário do Auth, nome, dia do salário, preferências)
- `categorias` (padrão do sistema + do usuário; ícone, cor)
- `rendas` (salário e outras entradas recorrentes ou avulsas)
- `compromissos` — o que gera cobrança: tipo `fixa` (recorrente, sem fim), `parcelada`
  (compra/financiamento, N parcelas), `unica`; valor, dia de vencimento, início, forma de
  pagamento (cartão, boleto, pix…)
- `parcelas` — geradas a partir do compromisso (nº, vencimento, valor, `paga_em`)
- `lancamentos` — gastos à vista/entradas avulsas do dia a dia
- Views/RPCs: resumo do mês, dívida total restante, balanço mês a mês, gasto por categoria
- RLS em tudo: `user_id = auth.uid()`

## Pendências

- [x] Supabase: projeto **Connect_pessoal** (ref `pbltiqqvomvovfpwzggm`, `sa-east-1`), banco vazio.
      Acesso pelo ambiente de nuvem "Connect Digital (Pessoal/Controle/Financeiro)" (token salvo
      como segredo de rede para `api.supabase.com`; SQL via Management API
      `POST /v1/projects/{ref}/database/query`). O conector MCP do Supabase aponta para outra conta.
- [x] Banco: migrations 0001–0005 aplicadas e testadas (local + teste no banco real, desfeito).
- [x] Cadastro aberto desligado; senha mínima 8.
- [x] Servidor: leituras, server actions, IA de áudio (rota), cron de avisos, service worker.
- [x] Front: login, início (cartões estilo Wallet + abertura animada), agenda, lançar (com áudio), contas, cartões, balanço, ajustes, PWA (manifest/ícones).
- [ ] Reconectar a Vercel e criar o projeto (variáveis do .env.example, chaves VAPID, CRON_SECRET).
- [ ] Chave `GEMINI_API_KEY` (Google Cloud) na Vercel.
- [ ] Fase 2: WhatsApp (Meta Cloud API) — confirmar se o número conciliado pode ser usado.
- [ ] Fase posterior: integrar pró-labore do sistema de refrigeração.
