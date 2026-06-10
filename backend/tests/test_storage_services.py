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

async def test_upload_and_delete_file(db):
    settings = get_settings()
    
    # 1. Create a valid small PNG image (100x100)
    file_content = create_test_image(100, 100, "PNG")
    file_obj = BytesIO(file_content)
    upload_file = UploadFile(
        file=file_obj,
        filename="test_image.png",
        headers={"content-type": "image/png"}
    )
    
    file_url = await StorageService.upload_file(upload_file, folder="test-folder")
    
    assert file_url.startswith(f"{settings.s3_public_url}/{settings.s3_bucket_name}/test-folder/")
    assert file_url.endswith(".png")
    
    # Verify it was uploaded to mock S3 and has correct size (not resized since width < 1920)
    import boto3
    s3 = boto3.client("s3", region_name=settings.s3_region)
    prefix = f"{settings.s3_public_url}/{settings.s3_bucket_name}/"
    key = file_url[len(prefix):]
    obj = s3.get_object(Bucket=settings.s3_bucket_name, Key=key)
    
    from PIL import Image
    img = Image.open(BytesIO(obj["Body"].read()))
    assert img.width == 100
    assert img.height == 100
    
    await StorageService.delete_file(file_url)
    
    with pytest.raises(HTTPException) as exc_info:
        await StorageService.delete_file("http://invalid-url.com/somefile.png")
    assert exc_info.value.status_code == 400

async def test_upload_and_resize_large_image(db):
    settings = get_settings()
    
    # Create a large image: 3000 x 1500 (aspect ratio 2:1)
    file_content = create_test_image(3000, 1500, "JPEG")
    file_obj = BytesIO(file_content)
    upload_file = UploadFile(
        file=file_obj,
        filename="large.jpg",
        headers={"content-type": "image/jpeg"}
    )
    
    file_url = await StorageService.upload_file(upload_file, folder="resized")
    
    import boto3
    s3 = boto3.client("s3", region_name=settings.s3_region)
    prefix = f"{settings.s3_public_url}/{settings.s3_bucket_name}/"
    key = file_url[len(prefix):]
    obj = s3.get_object(Bucket=settings.s3_bucket_name, Key=key)
    
    from PIL import Image
    img = Image.open(BytesIO(obj["Body"].read()))
    # Must be resized to max width (1920) and height kept proportionally (960)
    assert img.width == settings.s3_max_image_width
    assert img.height == 960

async def test_upload_invalid_image(db):
    # Upload invalid/corrupted bytes with an image/jpeg content type
    file_content = b"not a real image file content"
    file_obj = BytesIO(file_content)
    upload_file = UploadFile(
        file=file_obj,
        filename="corrupt.jpg",
        headers={"content-type": "image/jpeg"}
    )
    
    with pytest.raises(HTTPException) as exc_info:
        await StorageService.upload_file(upload_file)
    assert exc_info.value.status_code == 400
    assert "Invalid or corrupted image file" in exc_info.value.detail

async def test_initialize_bucket(db):
    await StorageService.initialize_bucket()
