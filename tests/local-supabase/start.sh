#!/usr/bin/env bash
# A small Supabase-compatible stack for running the acceptance matrix against a real Postgres:
# your own local Postgres + PostgREST (Docker) + a tiny gateway for auth and storage.
# Needs: psql access to a local Postgres as a superuser, Docker, Node.
#
#   PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres tests/local-supabase/start.sh
#
# It creates (and replaces) the database "skf_matrix", applies supabase/migrations, adds one
# admin and one ordinary user, then prints the commands to build and test against it.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-postgres}"
DB=skf_matrix
SECRET="matrix-jwt-secret-at-least-32-characters"
REST_PORT=54322
GATE_PORT=54321

docker rm -f skf-postgrest >/dev/null 2>&1 || true
psql -q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/local-supabase/shim.sql
for f in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; done
psql -q -v ON_ERROR_STOP=1 -d "$DB" <<'SQL'
insert into auth.users (id) values ('00000000-0000-4000-8000-0000000000a1'), ('00000000-0000-4000-8000-0000000000b2');
insert into public.profiles (id, phone, name, is_admin) values
  ('00000000-0000-4000-8000-0000000000a1', '9000000001', 'Matrix Admin', true),
  ('00000000-0000-4000-8000-0000000000b2', '9000000002', 'Matrix User', false);
SQL

docker run -d --name skf-postgrest --network host \
  -e PGRST_DB_URI="postgres://authenticator:matrix@$PGHOST:$PGPORT/$DB" \
  -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$SECRET" \
  -e PGRST_SERVER_PORT=$REST_PORT -e PGRST_DB_MAX_ROWS=1000 postgrest/postgrest:v12.2.3 >/dev/null

pkill -f "local-supabase/gateway.ts" >/dev/null 2>&1 || true
nohup npx tsx tests/local-supabase/gateway.ts $GATE_PORT "http://127.0.0.1:$REST_PORT" "$SECRET" >/tmp/skf-gateway.log 2>&1 &

ANON=$(node -e '
const c=require("crypto"),b=(v)=>Buffer.from(JSON.stringify(v)).toString("base64url");
const body=b({alg:"HS256",typ:"JWT"})+"."+b({iss:"supabase",role:"anon",iat:1700000000,exp:4102444800});
console.log(body+"."+c.createHmac("sha256",process.argv[1]).update(body).digest("base64url"))' "$SECRET")

for i in $(seq 1 40); do curl -sf "http://127.0.0.1:$GATE_PORT/rest/v1/library_recipes?select=id&limit=1" -H "Authorization: Bearer $ANON" >/dev/null && break; sleep 0.5; done
echo "Local stack is up: http://127.0.0.1:$GATE_PORT (database $DB)"
echo
echo "Build the app for it, then run the matrix:"
echo "  NEXT_DIST_DIR=.next-sb NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:$GATE_PORT NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON npm run build"
echo "  NEXT_DIST_DIR=.next-sb MATRIX_SUPABASE_URL=http://127.0.0.1:$GATE_PORT MATRIX_JWT_SECRET=$SECRET npm run test:matrix"
