import pytest
from fastapi import UploadFile, HTTPException
from io import BytesIO
from app.services.storage import StorageService
from app.core.config import get_settings

pytestmark = pytest.mark.asyncio

def create_test_image(width: int, height: int, format: str = "PNG") -> bytes:
    from PIL import Image
    img = Image.new("RGB", (width, height), color="red")
    out = BytesIO()
    img.save(out, format=format)
    return out.getvalue()

def make_upload(content: bytes, filename: str, content_type: str) -> UploadFile:
    return UploadFile(
        file=BytesIO(content),
        filename=filename,
        headers={"content-type": content_type},
    )

def fetch_stored(file_url: str) -> bytes:
    import boto3
    settings = get_settings()
    s3 = boto3.client("s3", region_name=settings.s3_region)
    prefix = f"{settings.s3_public_url}/{settings.s3_bucket_name}/"
    key = file_url[len(prefix):]
    return s3.get_object(Bucket=settings.s3_bucket_name, Key=key)["Body"].read()

async def test_upload_and_delete_image(db):
    settings = get_settings()

    upload_file = make_upload(create_test_image(100, 100, "PNG"), "test_image.png", "image/png")
    file_url, width, height = await StorageService.upload_image(upload_file, folder="test-folder")

    assert file_url.startswith(f"{settings.s3_public_url}/{settings.s3_bucket_name}/test-folder/")
    # stored as WebP whatever arrived — see test_everything_is_stored_as_webp
    assert file_url.endswith(".webp")
    assert (width, height) == (100, 100)

    from PIL import Image
    img = Image.open(BytesIO(fetch_stored(file_url)))
    assert (img.width, img.height) == (100, 100)

    await StorageService.delete_file(file_url)

    with pytest.raises(HTTPException) as exc_info:
        await StorageService.delete_file("http://invalid-url.com/somefile.png")
    assert exc_info.value.status_code == 400

async def test_upload_and_resize_large_image(db):
    settings = get_settings()

    # 3000 x 1500 (aspect ratio 2:1) must come back capped at the max width.
    upload_file = make_upload(create_test_image(3000, 1500, "JPEG"), "large.jpg", "image/jpeg")
    file_url, width, height = await StorageService.upload_image(upload_file, folder="resized")

    assert (width, height) == (settings.s3_max_image_width, 960)

    from PIL import Image
    img = Image.open(BytesIO(fetch_stored(file_url)))
    assert img.width == settings.s3_max_image_width
    assert img.height == 960

async def test_upload_invalid_image(db):
    upload_file = make_upload(b"not a real image file content", "corrupt.jpg", "image/jpeg")

    with pytest.raises(HTTPException) as exc_info:
        await StorageService.upload_image(upload_file)
    assert exc_info.value.status_code == 400
    assert "Invalid or corrupted image file" in exc_info.value.detail

async def test_upload_rejects_svg(db):
    """SVG is an XML document that can carry script, and media is served from the app's
    own origin — it must never be stored, however it is labelled."""
    svg = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    upload_file = make_upload(svg, "payload.svg", "image/svg+xml")

    with pytest.raises(HTTPException) as exc_info:
        await StorageService.upload_image(upload_file)
    assert exc_info.value.status_code == 400

@pytest.mark.parametrize("source_format, filename", [
    ("PNG", "shot.png"), ("JPEG", "photo.jpg"), ("WEBP", "already.webp"), ("GIF", "anim.gif"),
])
async def test_everything_is_stored_as_webp(db, source_format, filename):
    """The stored format is the server's choice, not the client's.

    The browser already asks for WebP, but `canvas.toBlob` quietly falls back to PNG
    where it cannot encode it — which is how 5 MB lossless wall photos ended up in the
    bucket. Only the server can make this a guarantee.
    """
    upload = make_upload(create_test_image(300, 200, source_format), filename, "image/png")
    url, _, _ = await StorageService.upload_image(upload, folder="formats")

    assert url.endswith(".webp")
    from PIL import Image
    assert Image.open(BytesIO(fetch_stored(url))).format == "WEBP"


async def test_opaque_alpha_channel_is_dropped(db):
    """Screenshots and canvas exports carry an unused alpha channel that costs bytes."""
    from PIL import Image
    opaque = Image.new("RGBA", (400, 300), (255, 0, 0, 255))
    buf = BytesIO(); opaque.save(buf, format="PNG")

    url, _, _ = await StorageService.upload_image(
        make_upload(buf.getvalue(), "opaque.png", "image/png"), folder="alpha")

    assert Image.open(BytesIO(fetch_stored(url))).mode == "RGB"


async def test_real_transparency_is_preserved(db):
    """Canvas overlays are drawings on a transparent background — flattening them to a
    white rectangle would hide the scheme underneath. This is why the output format is
    WebP and not JPEG."""
    from PIL import Image
    overlay = Image.new("RGBA", (400, 300), (0, 0, 0, 0))
    overlay.putpixel((10, 10), (255, 0, 0, 255))
    buf = BytesIO(); overlay.save(buf, format="PNG")

    url, _, _ = await StorageService.upload_image(
        make_upload(buf.getvalue(), "canvas.png", "image/png"), folder="canvases")

    stored = Image.open(BytesIO(fetch_stored(url)))
    assert stored.mode in ("RGBA", "LA")
    assert stored.getchannel("A").getextrema()[0] == 0


async def test_webp_is_much_smaller_than_the_png_it_replaces(db):
    """The point of the change, pinned with a number."""
    from PIL import Image
    import random
    random.seed(0)
    # noise resists PNG compression the way a photograph does
    photo = Image.new("RGB", (900, 700))
    photo.putdata([(random.randint(0, 255),) * 3 for _ in range(900 * 700)])
    buf = BytesIO(); photo.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    url, _, _ = await StorageService.upload_image(
        make_upload(png_bytes, "wall.png", "image/png"), folder="size")

    assert len(fetch_stored(url)) < len(png_bytes) / 2


async def test_stored_content_type_ignores_client_headers(db):
    """A real PNG mislabelled as SVG must be stored as image/webp, not as the client
    claimed — otherwise the bucket serves attacker-chosen content types."""
    upload_file = make_upload(create_test_image(50, 50, "PNG"), "sneaky.svg", "image/svg+xml")
    file_url, _, _ = await StorageService.upload_image(upload_file, folder="types")

    assert file_url.endswith(".webp")

    import boto3
    settings = get_settings()
    s3 = boto3.client("s3", region_name=settings.s3_region)
    prefix = f"{settings.s3_public_url}/{settings.s3_bucket_name}/"
    head = s3.head_object(Bucket=settings.s3_bucket_name, Key=file_url[len(prefix):])
    assert head["ContentType"] == "image/webp"

async def test_upload_rejects_oversized_file(db, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "s3_max_file_size_mb", 1)

    oversized = b"x" * (2 * 1024 * 1024)
    upload_file = make_upload(oversized, "big.png", "image/png")

    with pytest.raises(HTTPException) as exc_info:
        await StorageService.upload_image(upload_file)
    assert exc_info.value.status_code == 413

async def test_upload_image_and_thumbnail(db):
    upload_file = make_upload(create_test_image(1000, 800, "PNG"), "scheme.png", "image/png")
    url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(
        upload_file, folder="schemes"
    )

    assert (width, height) == (1000, 800)
    assert thumb_url.endswith("_thumb.webp")

    from PIL import Image
    thumb = Image.open(BytesIO(fetch_stored(thumb_url)))
    assert max(thumb.width, thumb.height) <= 400

async def test_initialize_bucket(db):
    await StorageService.initialize_bucket()
