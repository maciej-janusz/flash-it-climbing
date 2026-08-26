from io import BytesIO
from typing import NamedTuple
from fastapi import HTTPException
from app.core.config import get_settings
from PIL import Image

ALLOWED_INPUT_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}

OUTPUT_FORMAT = "WEBP"
OUTPUT_CONTENT_TYPE = "image/webp"
OUTPUT_EXTENSION = "webp"

WEBP_QUALITY = 85


class ProcessedImage(NamedTuple):
    content: bytes
    width: int
    height: int
    content_type: str
    extension: str


def _open(file_content: bytes) -> Image.Image:
    img = Image.open(BytesIO(file_content))
    if (img.format or "").upper() not in ALLOWED_INPUT_FORMATS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image format. Allowed: {', '.join(sorted(ALLOWED_INPUT_FORMATS))}",
        )
    if getattr(img, "n_frames", 1) > 1:
        raise HTTPException(status_code=400, detail="Animated images are not supported")
    return img


def _drop_unused_alpha(img: Image.Image) -> Image.Image:
    """Discard an alpha channel that is fully opaque.

    Screenshots and canvas exports carry one whether or not anything is transparent —
    every large scheme background in the bucket is RGBA with alpha pinned at 255 — and
    it costs bytes for nothing. Genuinely transparent images keep theirs; WebP supports
    alpha, which is why the output format is WebP rather than JPEG.
    """
    if img.mode not in ("RGBA", "LA"):
        return img
    if img.getchannel("A").getextrema()[0] == 255:
        return img.convert("RGB" if img.mode == "RGBA" else "L")
    return img


def _encode(img: Image.Image) -> bytes:
    out = BytesIO()
    img.save(out, format=OUTPUT_FORMAT, quality=WEBP_QUALITY, method=4)
    return out.getvalue()


class ImageProcessor:
    @staticmethod
    def process_and_resize(file_content: bytes) -> ProcessedImage:
        """Validate, normalise and (if needed) shrink an uploaded image.

        The bytes are always re-encoded from what Pillow decoded rather than passed
        through, so what lands in the bucket is a plain image: no EXIF, and no room for
        a file that is simultaneously a valid image and a valid HTML/SVG document.
        """
        settings = get_settings()

        try:
            img = _open(file_content)

            width, height = img.width, img.height
            if height == 0 or width == 0:
                raise HTTPException(status_code=400, detail="Invalid image dimensions")

            aspect_ratio = max(width / height, height / width)
            if aspect_ratio > settings.s3_max_aspect_ratio:
                raise HTTPException(
                    status_code=400,
                    detail=f"Image aspect ratio {aspect_ratio:.2f} exceeds maximum allowed ({settings.s3_max_aspect_ratio})"
                )

            if width > settings.s3_max_image_width:
                height = int(height * (settings.s3_max_image_width / width))
                width = settings.s3_max_image_width
                img = img.resize((width, height), Image.Resampling.LANCZOS)

            img = _drop_unused_alpha(img)

            return ProcessedImage(
                _encode(img), width, height, OUTPUT_CONTENT_TYPE, OUTPUT_EXTENSION
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid or corrupted image file: {str(e)}"
            )

    @staticmethod
    def create_thumbnail(file_content: bytes, max_size: int = 400) -> bytes:
        try:
            img = _open(file_content)
            img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            return _encode(_drop_unused_alpha(img))
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Failed to create thumbnail: {str(e)}"
            )
