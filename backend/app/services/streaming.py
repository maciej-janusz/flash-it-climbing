import httpx
from fastapi import HTTPException
import urllib.parse

class StreamingService:
    """Service responsible for extracting metadata from video streaming platforms."""

    @staticmethod
    async def extract_video_metadata(video_url: str) -> dict:
        if "youtube.com" in video_url or "youtu.be" in video_url:
            return await StreamingService._fetch_youtube_oembed(video_url)
        elif "vimeo.com" in video_url:
            return await StreamingService._fetch_vimeo_oembed(video_url)
        else:
            raise HTTPException(status_code=400, detail="Unsupported video streaming platform. Please provide YouTube or Vimeo URL.")

    @staticmethod
    async def _fetch_youtube_oembed(url: str) -> dict:
        oembed_url = f"https://www.youtube.com/oembed?url={urllib.parse.quote(url)}&format=json"
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(oembed_url)
            except httpx.RequestError:
                raise HTTPException(status_code=400, detail="Failed to connect to YouTube")
                
            if response.status_code != 200:
                raise HTTPException(status_code=400, detail="Invalid or private YouTube URL")
                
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
                raise HTTPException(status_code=400, detail="Failed to connect to Vimeo")
                
            if response.status_code != 200:
                raise HTTPException(status_code=400, detail="Invalid or private Vimeo URL")
                
            data = response.json()
            return {
                "video_url": url,
                "thumbnail_url": data.get("thumbnail_url"),
                "duration_seconds": data.get("duration", 0)
            }
