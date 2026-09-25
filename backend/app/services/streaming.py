import re
import httpx
from fastapi import HTTPException
import urllib.parse

YOUTUBE_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"}
VIMEO_HOSTS = {"vimeo.com", "www.vimeo.com", "player.vimeo.com"}
INSTAGRAM_HOSTS = {"instagram.com", "www.instagram.com", "m.instagram.com"}

# /reel/{code}, /reels/{code}, /p/{code}, optionally prefixed with /{username}
INSTAGRAM_PATH_RE = re.compile(r"^/(?:[\w.]+/)?(reels?|p)/([A-Za-z0-9_-]+)/?$")


class StreamingService:
    """Service responsible for extracting metadata from video streaming platforms."""

    @staticmethod
    async def extract_video_metadata(video_url: str) -> dict:
        host = (urllib.parse.urlparse(video_url.strip()).hostname or "").lower()
        if host in YOUTUBE_HOSTS:
            return await StreamingService._fetch_youtube_oembed(video_url)
        elif host in VIMEO_HOSTS:
            return await StreamingService._fetch_vimeo_oembed(video_url)
        elif host in INSTAGRAM_HOSTS:
            return StreamingService._parse_instagram(video_url)
        else:
            raise HTTPException(status_code=400, detail="UNSUPPORTED_VIDEO_PLATFORM")

    @staticmethod
    def _parse_instagram(url: str) -> dict:
        # Instagram's oEmbed needs a Meta app token and its CDN thumbnails are signed and
        # expire, so the URL is only validated and normalised — no thumbnail is stored.
        parsed = urllib.parse.urlparse(url.strip())
        match = INSTAGRAM_PATH_RE.match(parsed.path)
        if parsed.scheme not in ("http", "https") or not match:
            raise HTTPException(status_code=400, detail="INVALID_INSTAGRAM_URL")

        kind = "p" if match.group(1) == "p" else "reel"
        return {
            "video_url": f"https://www.instagram.com/{kind}/{match.group(2)}/",
            "thumbnail_url": "",
            "duration_seconds": 0,
        }

    @staticmethod
    async def _fetch_youtube_oembed(url: str) -> dict:
        oembed_url = f"https://www.youtube.com/oembed?url={urllib.parse.quote(url)}&format=json"
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(oembed_url)
            except httpx.RequestError:
                raise HTTPException(status_code=400, detail="YOUTUBE_CONNECTION_FAILED")

            if response.status_code != 200:
                raise HTTPException(status_code=400, detail="INVALID_YOUTUBE_URL")

            data = response.json()
            # YouTube oEmbed does not provide duration, we set it to 0
            return {
                "video_url": url,
                "thumbnail_url": data.get("thumbnail_url"),
                "duration_seconds": 0
            }

    @staticmethod
    async def _fetch_vimeo_oembed(url: str) -> dict:
        oembed_url = f"https://vimeo.com/api/oembed.json?url={urllib.parse.quote(url)}"
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(oembed_url)
            except httpx.RequestError:
                raise HTTPException(status_code=400, detail="VIMEO_CONNECTION_FAILED")

            if response.status_code != 200:
                raise HTTPException(status_code=400, detail="INVALID_VIMEO_URL")

            data = response.json()
            return {
                "video_url": url,
                "thumbnail_url": data.get("thumbnail_url"),
                "duration_seconds": data.get("duration", 0)
            }
