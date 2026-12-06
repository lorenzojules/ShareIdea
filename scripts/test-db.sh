#!/usr/bin/env bash
# Recreates a throwaway database, applies migrations on top of a minimal Supabase
# stub, then runs the RLS / workflow test suite. Requires a local PostgreSQL superuser
# (set PGHOST/PGUSER as needed).
set -euo pipefail
DB=${TEST_DB:-gcn_test}
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)
cd "$(dirname "$0")/.."
"${PSQL[@]}" -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f supabase/tests/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do
  echo "applying $(basename "$f")"
  "${PSQL[@]}" -d "$DB" -f "$f"
done
for t in supabase/tests/[1-9]*.sql; do
  echo "running $(basename "$t")"
  "${PSQL[@]}" -d "$DB" -f "$t" >/dev/null
done
echo "ALL DATABASE TESTS PASSED"
