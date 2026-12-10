#!/usr/bin/env bash
# Gera src/lib/database.types.ts a partir do banco do Supabase (Management API).
# Precisa de acesso a api.supabase.com (token no ambiente/proxy ou SUPABASE_ACCESS_TOKEN).
set -euo pipefail
REF="${SUPABASE_PROJECT_REF:-pbltiqqvomvovfpwzggm}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
AUTH=()
[ -n "${SUPABASE_ACCESS_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN")
curl -fsS "${AUTH[@]}" "https://api.supabase.com/v1/projects/$REF/types/typescript?included_schemas=public" \
  | python3 -c "import json,sys; sys.stdout.write(json.load(sys.stdin)['types'])" > "$ROOT/src/lib/database.types.ts"
echo "✔ src/lib/database.types.ts"
