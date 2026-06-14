from io import BytesIO
from typing import Tuple
from fastapi import HTTPException
from app.core.config import get_settings

class ImageProcessor:
    @staticmethod
    def process_and_resize(file_content: bytes) -> Tuple[bytes, int, int]:
        """
        Validates, resizes if necessary, and returns the processed image bytes 
        along with its final width and height.
        """
        settings = get_settings()
        from PIL import Image
        
        try:
            img = Image.open(BytesIO(file_content))
            img_format = img.format or "JPEG"
            
            width = img.width
            height = img.height
            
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
                
                out_buffer = BytesIO()
                img.save(out_buffer, format=img_format)
                file_content = out_buffer.getvalue()
                
            return file_content, width, height
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid or corrupted image file: {str(e)}"
            )

    @staticmethod
    def create_thumbnail(file_content: bytes, max_size: int = 400) -> bytes:
        from PIL import Image
        try:
            img = Image.open(BytesIO(file_content))
            img_format = img.format or "JPEG"
            img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            out_buffer = BytesIO()
            img.save(out_buffer, format=img_format)
            return out_buffer.getvalue()
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Failed to create thumbnail: {str(e)}"
            )
