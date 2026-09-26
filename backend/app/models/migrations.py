from datetime import datetime

from beanie import Document
from pydantic import Field
from pymongo import IndexModel

from app.core.time import utcnow


class AppliedMigration(Document):
    """Marks a data migration (`app/db/migrations/`) as already applied, so the
    runner (`scripts/run_migrations.py`) never re-runs it on a later deploy."""

    name: str = Field(..., description="Migration module name, e.g. '0001_backfill_item_ids'")
    applied_at: datetime = Field(default_factory=utcnow)

    class Settings:
        name = "applied_migrations"
        indexes = [
            IndexModel("name", unique=True),
        ]
