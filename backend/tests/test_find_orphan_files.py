from datetime import timedelta

import pytest

from app.core.config import get_settings
from app.models.betadocs import BetaDocument
from app.schemas.betadocs import BetaCreate, ImageMedia, RouteMedia
from app.services.betadocs import BetaDocsCoreService
from scripts.find_orphan_files import delete_orphans, find_orphans

pytestmark = pytest.mark.asyncio


def _url(key: str) -> str:
    settings = get_settings()
    return f"{settings.s3_public_url}/{settings.s3_bucket_name}/{key}"


async def test_finds_only_unreferenced_files_in_document_folders(mock_s3, test_user, test_route):
    bucket = get_settings().s3_bucket_name
    for key in ["media_images/used.png", "media_images/used_thumb.png", "media_images/old_thumb.png", "avatars/someone.png"]:
        mock_s3.put_object(Bucket=bucket, Key=key, Body=b"x")

    beta = await BetaDocsCoreService.create_beta(BetaCreate(route_id=test_route.id), test_user)
    doc = await BetaDocument.get(beta["id"])
    doc.items.append(RouteMedia(content=ImageMedia(
        url=_url("media_images/used.png"), thumbnail_url=_url("media_images/used_thumb.png"), width=1, height=1,
    )))
    await BetaDocsCoreService.commit(doc)

    orphans = await find_orphans(min_age=timedelta(0))
    assert orphans == ["media_images/old_thumb.png"]

    # Files younger than the cutoff may belong to an upload whose save is in flight.
    assert await find_orphans(min_age=timedelta(hours=1)) == []

    await delete_orphans(orphans)
    remaining = {o["Key"] for o in mock_s3.list_objects_v2(Bucket=bucket)["Contents"]}
    assert remaining == {"media_images/used.png", "media_images/used_thumb.png", "avatars/someone.png"}
