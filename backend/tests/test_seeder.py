"""Tag seeding.

A tag's slug is its primary key, and that key is what user route preferences, route
`tag_stats`, topo line metadata and the hashtag spans inside beta HTML all store.
Nothing repairs those references, so the property that matters most is that re-seeding
never changes an existing tag's id.
"""
import pytest

from app.db.seed_data import TAGS
from app.db.seeder import seed_tags
from app.models.tags import TagDocument

pytestmark = pytest.mark.asyncio


async def test_seeds_an_empty_database(db):
    await seed_tags()

    tags = await TagDocument.find_all().to_list()
    assert len(tags) == len(TAGS)
    assert {t.id for t in tags} == {slug for slug, _, _ in TAGS}
    assert {t.category for t in tags} == {"formation", "style", "grip"}
    assert all(t.translations.get("en") and t.translations.get("pl") for t in tags)


async def test_slugs_are_unique_and_well_formed():
    import re

    slugs = [slug for slug, _, _ in TAGS]
    assert len(slugs) == len(set(slugs))
    # must satisfy the TagSlug constraint applied to every reference
    assert all(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", s) and len(s) <= 40 for s in slugs)


async def test_reseeding_is_a_no_op(db):
    """The guarantee everything else depends on."""
    await seed_tags()
    before = {t.id: (t.category, t.translations) for t in await TagDocument.find_all().to_list()}

    await seed_tags()
    after = {t.id: (t.category, t.translations) for t in await TagDocument.find_all().to_list()}

    assert before == after
    assert len(after) == len(TAGS)


async def test_new_vocabulary_entry_reaches_a_populated_database(db, monkeypatch):
    """A count-based guard would skip this — the vocabulary grows over time."""
    await seed_tags()

    extended = TAGS + [("dyno", "style", {"en": "Dyno", "pl": "Rzut"})]
    monkeypatch.setattr("app.db.seeder.TAGS", extended)
    await seed_tags()

    tags = {t.id: t for t in await TagDocument.find_all().to_list()}
    assert len(tags) == len(TAGS) + 1
    assert tags["dyno"].translations["pl"] == "Rzut"


async def test_renaming_updates_in_place(db, monkeypatch):
    """Editing a display name must not mint a new id — references point at the slug."""
    await seed_tags()

    renamed = [
        (slug, category, {"en": "Ceiling", "pl": "Okap"} if slug == "roof" else names)
        for slug, category, names in TAGS
    ]
    monkeypatch.setattr("app.db.seeder.TAGS", renamed)
    await seed_tags()

    roof = await TagDocument.get("roof")
    assert roof.translations["en"] == "Ceiling"
    assert await TagDocument.find_all().count() == len(TAGS)


async def test_tag_is_addressable_by_slug(db):
    """The point of the change: a reference reads as what it means."""
    await seed_tags()

    tag = await TagDocument.get("heel-hook")
    assert tag is not None
    assert tag.category == "style"
    assert tag.translations["pl"] == "Haczenie pięty"
