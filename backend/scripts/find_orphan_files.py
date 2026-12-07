"""Lists (and optionally deletes) files in the document folders of the media bucket that
no BetaDocument or TopoDocument references any more.

Such files were left behind by earlier versions of the save path: replacing a media or
scheme image deleted the old full-size image but not its thumbnail, and switching an
image section to a video kept the image's thumbnail too.

Only the folders that BetaDocs and Topos write to are scanned (avatars and anything
else in the bucket are never touched), and files younger than `--min-age-hours` are
skipped: an upload is stored a moment before the document that references it is
saved, so a brand-new file is not an orphan yet.

Dry run by default — it only prints what it would delete:

    python -m scripts.find_orphan_files
    python -m scripts.find_orphan_files --delete
"""
import argparse
import asyncio
import logging
from datetime import datetime, timedelta, timezone

import anyio

from app.core.config import get_settings
from app.db.mongo import create_client, init_beanie_for_models
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.services.storage import StorageService

logger = logging.getLogger(__name__)

DOCUMENT_FOLDERS = ("schemes/", "canvases/", "media_images/", "topos/")


def _item_urls(item) -> list:
    urls = [getattr(item, "image_url", None), getattr(item, "thumbnail_url", None), getattr(item, "canvas_url", None)]
    content = getattr(item, "content", None)
    if content is not None:
        urls += [getattr(content, "url", None), getattr(content, "thumbnail_url", None)]
    return urls


async def referenced_keys() -> set[str]:
    settings = get_settings()
    prefix = f"{settings.s3_public_url}/{settings.s3_bucket_name}/"
    keys = set()
    for model in (BetaDocument, TopoDocument):
        async for doc in model.find_all():
            for url in [doc.thumbnail_url, *(u for item in doc.items for u in _item_urls(item))]:
                if url and url.startswith(prefix):
                    keys.add(url[len(prefix):])
    return keys


def _stored_keys(min_age: timedelta) -> list[str]:
    settings = get_settings()
    client = StorageService._get_client()
    cutoff = datetime.now(timezone.utc) - min_age
    keys = []
    paginator = client.get_paginator("list_objects_v2")
    for folder in DOCUMENT_FOLDERS:
        for page in paginator.paginate(Bucket=settings.s3_bucket_name, Prefix=folder):
            for obj in page.get("Contents", []):
                if obj["LastModified"] <= cutoff:
                    keys.append(obj["Key"])
    return keys


async def find_orphans(min_age: timedelta = timedelta(hours=24)) -> list[str]:
    stored = await anyio.to_thread.run_sync(_stored_keys, min_age)
    referenced = await referenced_keys()
    return sorted(key for key in stored if key not in referenced)


def _delete_keys(keys: list[str]) -> None:
    settings = get_settings()
    client = StorageService._get_client()
    for start in range(0, len(keys), 1000):
        batch = keys[start:start + 1000]
        client.delete_objects(
            Bucket=settings.s3_bucket_name,
            Delete={"Objects": [{"Key": key} for key in batch], "Quiet": True},
        )


async def delete_orphans(keys: list[str]) -> None:
    await anyio.to_thread.run_sync(_delete_keys, keys)


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--delete", action="store_true", help="delete the orphans instead of only listing them")
    parser.add_argument("--min-age-hours", type=float, default=24, help="ignore files younger than this (default: 24)")
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO)
    settings = get_settings()
    client = create_client()
    await init_beanie_for_models(client[settings.mongo_db], [BetaDocument, TopoDocument])

    orphans = await find_orphans(timedelta(hours=args.min_age_hours))
    for key in orphans:
        print(key)
    logger.info("%d orphaned file(s) in %s", len(orphans), ", ".join(DOCUMENT_FOLDERS))

    if args.delete and orphans:
        await delete_orphans(orphans)
        logger.info("Deleted %d orphaned file(s)", len(orphans))


if __name__ == "__main__":
    asyncio.run(main())
