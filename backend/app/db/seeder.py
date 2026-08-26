import logging

import httpx

from app.core.time import utcnow
from app.db.seed_data import TAGS
from app.models.routebase import CountryDocument
from app.models.tags import TagDocument

logger = logging.getLogger(__name__)

COUNTRIES_API_URL = "https://restcountries.com/v3.1/all?fields=name,cca2,flag"


async def seed_tags() -> None:
    """Insert missing tags and refresh the display names of existing ones.

    Deliberately not guarded on 'the collection is non-empty': the vocabulary grows
    over time, and a tag added to TAGS has to reach an already-populated database on
    the next boot. The slug is the document's `_id`, so an entry that is already there
    is matched rather than duplicated, and every reference to it keeps resolving.
    """
    collection = TagDocument.get_motor_collection()

    existing = {
        doc["_id"]: doc
        async for doc in collection.find({}, {"category": 1, "translations": 1})
    }

    inserted = 0
    updated = 0
    for slug, category, translations in TAGS:
        current = existing.get(slug)
        if current is None:
            await TagDocument(id=slug, category=category, translations=translations).insert()
            inserted += 1
        elif current.get("category") != category or current.get("translations") != translations:
            await collection.update_one(
                {"_id": slug},
                {"$set": {"category": category, "translations": translations, "updated_at": utcnow()}},
            )
            updated += 1

    if inserted or updated:
        logger.info("Tags seeded: %d inserted, %d updated", inserted, updated)
    else:
        logger.info("Tags up to date, skipping seeding.")

async def seed_countries():
    count = await CountryDocument.count()
    if count > 0:
        logger.info("Countries up to date, skipping seeding.")
        return

    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(COUNTRIES_API_URL, timeout=10.0)
            response.raise_for_status()

            countries_data = response.json()

            to_insert = [
                CountryDocument(
                    name=item["name"]["common"],
                    flag=item.get("flag", "🏳️")
                ) for item in countries_data
            ]

            if to_insert:
                await CountryDocument.insert_many(to_insert)
                logger.info("Inserted %d countries with flags into the database", len(to_insert))

        except Exception as e:
            logger.error("Error seeding countries: %s", e, exc_info=e)
