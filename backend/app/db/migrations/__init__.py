"""One-off data migrations, run in filename order by `scripts/run_migrations.py`.

Each module here exposes:
- `NAME: str` — a stable identifier (conventionally the filename minus `.py`), recorded
  in the `applied_migrations` collection once the migration has run so it is never
  re-applied on a later deploy.
- `async def run() -> None` — the migration itself. Must be idempotent: the runner
  guards against re-running an already-applied migration, but a migration should still
  tolerate being re-run manually (e.g. after a failure) without corrupting data.

Add a new migration by creating `mNNNN_description.py` with the next number — the
runner discovers and orders modules by filename, so numbering must stay monotonic.
"""
