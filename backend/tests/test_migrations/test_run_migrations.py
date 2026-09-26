import pytest
from app.models.betadocs import BetaDocument
from app.models.migrations import AppliedMigration
from app.services.betadocs import BetaDocsCoreService
from app.schemas.betadocs import BetaCreate, SectionInsert, RouteDesc, RouteScheme
from scripts.run_migrations import apply_pending_migrations, discover_migrations


def test_discover_migrations_finds_the_backfill_migration():
    names = [m.NAME for m in discover_migrations()]
    assert "0001_backfill_item_ids" in names
    # Discovery order must be deterministic (filename order) — a runner that applies
    # migrations out of order could apply a later one before an earlier one it depends on.
    assert names == sorted(names)


@pytest.mark.asyncio
async def test_backfill_migration_pins_ids_and_order_on_legacy_items(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id = beta_data["id"]

    await BetaDocsCoreService.insert_section(str(beta_id), SectionInsert(insert_at=-1, data=RouteDesc(description="a")), test_user)
    await BetaDocsCoreService.insert_section(str(beta_id), SectionInsert(insert_at=-1, data=RouteScheme(image_url="", height=0, width=0, holds=[])), test_user)

    # Simulate a document that predates the item-id migration: strip `id`/`order` from
    # the raw stored items, the way a document written before this migration existed
    # would actually look on disk.
    await BetaDocument.get_motor_collection().update_one(
        {"_id": beta_id},
        {"$set": {"items.0": {"item_type": "desc", "ref_id": "T1", "description": "a"},
                   "items.1": {"item_type": "scheme", "ref_id": "S1", "image_url": "", "thumbnail_url": None, "height": 0, "width": 0, "holds": [], "canvas_url": None}}},
    )

    # Reading it now would fabricate a fresh, different id on every read — the exact
    # hazard this migration exists to close. Confirm that's really the pre-migration
    # state before asserting the fix.
    before_first = await BetaDocument.get(beta_id)
    before_second = await BetaDocument.get(beta_id)
    assert before_first.items[0].id != before_second.items[0].id

    await apply_pending_migrations()

    after_first = await BetaDocument.get(beta_id)
    after_second = await BetaDocument.get(beta_id)
    assert after_first.items[0].id == after_second.items[0].id
    assert after_first.items[1].id == after_second.items[1].id
    assert [i.order for i in after_first.items] == [0, 1]

    assert await AppliedMigration.find_one(AppliedMigration.name == "0001_backfill_item_ids") is not None


@pytest.mark.asyncio
async def test_backfill_migration_is_not_reapplied_on_a_second_run(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id = beta_data["id"]
    await BetaDocsCoreService.insert_section(str(beta_id), SectionInsert(insert_at=-1, data=RouteDesc(description="a")), test_user)

    await apply_pending_migrations()
    stable_id = (await BetaDocument.get(beta_id)).items[0].id

    # A document created after the migration already has a real id — a second run
    # must be a pure no-op for it, not reassign anything.
    await apply_pending_migrations()
    assert (await BetaDocument.get(beta_id)).items[0].id == stable_id
    assert await AppliedMigration.find(AppliedMigration.name == "0001_backfill_item_ids").count() == 1
