# Database operations

## Migrations
```bash
python manage.py makemigrations          # after changing a model
python manage.py migrate                 # apply
python manage.py showmigrations          # status
python manage.py makemigrations --check  # fails if models and migrations differ (also run by the tests)
```
Never edit or delete migrations that were already applied anywhere. Resetting a database deletes all its data — always ask first.
Verified: clean database → `migrate` works; Stage 1 schema with data → Stage 2 migrations apply; Stage 2 migrations roll back and re-apply.

## Backup (pg_dump)
Custom format is compressed and restores selectively:
```bash
pg_dump -h localhost -U canteen_user -d jntua_canteen -F c -f jntua_canteen_2026-12-04.dump
```
Windows: use the full path if `pg_dump` is not in PATH, e.g. `"C:\Program Files\PostgreSQL\16\bin\pg_dump.exe"`. Set the password with `set PGPASSWORD=...` or enter it when asked.
Plain-SQL alternative: `pg_dump ... -F p -f backup.sql`. Uploaded food images live in `backend/media/` and must be copied separately.
Neon: use its built-in point-in-time restore / branches and/or run `pg_dump` against the Neon host with `?sslmode=require`.

Schedule it (Windows Task Scheduler / cron) daily and keep copies off the machine.

## Recovery
```bash
# restore into a NEW empty database (safe way to check a backup)
createdb -h localhost -U postgres -O canteen_user jntua_restore
pg_restore -h localhost -U canteen_user -d jntua_restore --no-owner jntua_canteen_2026-12-04.dump
# plain SQL dump
psql -h localhost -U canteen_user -d jntua_restore -f backup.sql
```
To make the restored copy live, point `DB_NAME` at it (or rename databases while the app is stopped).
Restoring *over* a database that has data replaces that data: restore to a new database first and compare.
After restoring, run `python manage.py migrate` (does nothing if the dump is current) and `python manage.py check`.

## Performance notes
- Student order history: 1 count + 3 queries regardless of page size (`select_related` user/slot, `prefetch_related` items/payments); uses `(user, created_at)` index.
- Menu, categories (annotated count, no N+1), inventory and payment lists: 1–2 queries each. `tests/test_database.py::TestQueryCounts` fails if these grow with row count.
- Sales and dashboard queries filter on `created_at` ranges (not `created_at::date`) so the `created_at` index is usable.
- All lists are paginated with a deterministic ordering (`created_at DESC, id DESC`).
- `CONN_MAX_AGE=60` with connection health checks keeps connections reusable.
- Check a slow query with `EXPLAIN ANALYZE` in `psql`. On a tiny dev database PostgreSQL may choose a sequential scan even when an index exists; that is normal.
