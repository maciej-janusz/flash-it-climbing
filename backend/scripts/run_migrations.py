"""Applies every not-yet-applied migration in `app/db/migrations/`, in filename order.

Run automatically by CI/CD on every deploy (see .github/workflows/ci.yml) — safe to run
on every deploy even when there is nothing new to apply, since already-applied
migrations are skipped via the `applied_migrations` collection.

Usage: python -m scripts.run_migrations
"""
import asyncio
import importlib
import logging
import pkgutil

from app.core.config import get_settings
from app.db import migrations as migrations_pkg
from app.db.mongo import create_client, init_beanie_for_models
from app.models.betadocs import BetaDocument
from app.models.chat import Conversation, Message
from app.models.comments import BetaComment, TopoComment
from app.models.likes import BetaLike, TopoLike
from app.models.migrations import AppliedMigration
from app.models.moderation import ReportDocument
from app.models.routebase import CountryDocument, CragDocument, CragLocationHistory, RouteDocument
from app.models.tags import TagDocument
from app.models.topos import TopoDocument
from app.models.users import UserDocument, UserNameHistory

logger = logging.getLogger(__name__)

# Every model the app has — mirrors app.main's lifespan list. A migration can touch any
# of these (see e.g. m0002, which rewrites RouteDocument/UserDocument/TagDocument as
# well as Beta/TopoDocument), and Beanie only hydrates types it was initialised with —
# registering the full set here up front means adding a migration never also means
# remembering to extend this list.
ALL_MODELS = [
    RouteDocument, CragDocument, CountryDocument, CragLocationHistory, UserDocument,
    UserNameHistory, BetaDocument, TopoDocument, BetaLike, TopoLike, BetaComment,
    TopoComment, Conversation, Message, TagDocument, ReportDocument, AppliedMigration,
]


def discover_migrations() -> list:
    modules = []
    for info in sorted(pkgutil.iter_modules(migrations_pkg.__path__), key=lambda m: m.name):
        modules.append(importlib.import_module(f"{migrations_pkg.__name__}.{info.name}"))
    return modules


async def apply_pending_migrations() -> None:
    """Runs every not-yet-applied migration, in order. Assumes Beanie is already
    initialised (with at least `AppliedMigration` plus whatever models the migrations
    themselves touch) — kept separate from connection bootstrapping so it's callable
    directly against a test database, not just via the CLI entrypoint below."""
    applied = {doc.name async for doc in AppliedMigration.find_all()}

    for module in discover_migrations():
        name = module.NAME
        if name in applied:
            logger.info("Skipping already-applied migration: %s", name)
            continue
        logger.info("Applying migration: %s", name)
        await module.run()
        await AppliedMigration(name=name).insert()
        logger.info("Applied migration: %s", name)


async def main() -> None:
    logging.basicConfig(level=logging.INFO)
    settings = get_settings()
    client = create_client()
    db = client[settings.mongo_db]
    await init_beanie_for_models(db, ALL_MODELS)
    await apply_pending_migrations()


if __name__ == "__main__":
    asyncio.run(main())
