import uuid
import boto3
from botocore.exceptions import ClientError
from fastapi import HTTPException, UploadFile
from app.core.config import get_settings
import anyio
from app.services.image import ImageProcessor
import logging

logger = logging.getLogger(__name__)

class StorageService:
    @staticmethod
    def _get_client():
        settings = get_settings()
        return boto3.client(
            "s3",
            endpoint_url=settings.s3_endpoint_url,
            aws_access_key_id=settings.s3_access_key,
            aws_secret_access_key=settings.s3_secret_key,
            region_name=settings.s3_region,
        )

    @staticmethod
    async def initialize_bucket():
        """Creates the bucket if it does not exist, configures public anonymous read access, and applies lifecycle policy."""
        settings = get_settings()
        client = StorageService._get_client()
        
        def _init():
            try:
                try:
                    client.head_bucket(Bucket=settings.s3_bucket_name)
                except ClientError as e:
                    if e.response["Error"]["Code"] == "404":
                        client.create_bucket(Bucket=settings.s3_bucket_name)
                        bucket_policy = {
                            "Version": "2012-10-17",
                            "Statement": [
                                {
                                    "Sid": "PublicRead",
                                    "Effect": "Allow",
                                    "Principal": "*",
                                    "Action": ["s3:GetObject"],
                                    "Resource": [f"arn:aws:s3:::{settings.s3_bucket_name}/*"]
                                }
                            ]
                        }
                        import json
                        client.put_bucket_policy(
                            Bucket=settings.s3_bucket_name,
                            Policy=json.dumps(bucket_policy)
                        )
                        logger.info(f"Bucket '{settings.s3_bucket_name}' created and configured successfully.")
                    else:
                        raise e

            except Exception as e:
                logger.error(f"Error initializing bucket '{settings.s3_bucket_name}': {e}", exc_info=True)
        
        await anyio.to_thread.run_sync(_init)

    @staticmethod
    async def _read_within_limit(file: UploadFile) -> bytes:
        """Read an upload, rejecting anything over the configured size limit.

        The declared size is checked first so an oversized body is rejected before it
        is pulled into memory; it is advisory, so the real length is checked too.
        """
        settings = get_settings()
        max_bytes = settings.s3_max_file_size_mb * 1024 * 1024
        too_large = HTTPException(
            status_code=413,
            detail="FILE_TOO_LARGE",
        )

        if file.size and file.size > max_bytes:
            raise too_large

        content = await file.read()
        if len(content) > max_bytes:
            raise too_large
        return content

    @staticmethod
    async def _put_objects(objects: list[tuple[str, bytes, str]]) -> None:
        """Write a batch of (key, body, content_type) tuples to the bucket."""
        settings = get_settings()
        client = StorageService._get_client()

        def _upload():
            for key, body, content_type in objects:
                try:
                    client.put_object(
                        Bucket=settings.s3_bucket_name,
                        Key=key,
                        Body=body,
                        ContentType=content_type,
                    )
                except Exception as e:
                    logger.error("S3 upload failed for key %s: %s", key, e, exc_info=e)
                    raise HTTPException(status_code=500, detail="UPLOAD_FAILED")

        await anyio.to_thread.run_sync(_upload)

    @staticmethod
    def _public_url(key: str) -> str:
        settings = get_settings()
        return f"{settings.s3_public_url}/{settings.s3_bucket_name}/{key}"

    @staticmethod
    async def upload_image(file: UploadFile, folder: str = "media") -> tuple[str, int, int]:
        """Uploads an image, processes it, and returns the URL, width, and height."""
        raw = await StorageService._read_within_limit(file)
        image = ImageProcessor.process_and_resize(raw)

        # Key and content type come from the format Pillow actually decoded, never from
        # the client-supplied filename or Content-Type header.
        key = f"{folder}/{uuid.uuid4()}.{image.extension}"
        await StorageService._put_objects([(key, image.content, image.content_type)])

        return StorageService._public_url(key), image.width, image.height

    @staticmethod
    async def delete_file(file_url: str):
        """Deletes a file from S3 using its public URL."""
        settings = get_settings()
        client = StorageService._get_client()
        prefix = f"{settings.s3_public_url}/{settings.s3_bucket_name}/"
        if not file_url.startswith(prefix):
            raise HTTPException(status_code=400, detail="INVALID_FILE_URL")
            
        key = file_url[len(prefix):]
        
        def _delete():
            try:
                client.delete_object(Bucket=settings.s3_bucket_name, Key=key)
            except Exception as e:
                logger.error(f"S3 Delete failed for key {key}: {e}", exc_info=True)
                raise HTTPException(status_code=500, detail="DELETE_FAILED")
                
        await anyio.to_thread.run_sync(_delete)

    @staticmethod
    async def delete_files_quietly(*file_urls: str | None) -> None:
        """Best-effort cleanup of files that are no longer referenced: skips empty
        values, and logs instead of raising, because by the time this runs the document
        change it follows has already been committed."""
        for url in file_urls:
            if not url:
                continue
            try:
                await StorageService.delete_file(url)
            except Exception as e:
                logger.warning("Could not delete unreferenced file %s: %s", url, e)

    @staticmethod
    async def upload_image_and_thumbnail(file: UploadFile, folder: str = "media") -> tuple[str, str, int, int]:
        """Uploads an image, processes it, generates a thumbnail, and returns URLs and dimensions."""
        raw = await StorageService._read_within_limit(file)
        image = ImageProcessor.process_and_resize(raw)
        thumb_content = ImageProcessor.create_thumbnail(raw, max_size=400)

        base_uuid = uuid.uuid4()
        key = f"{folder}/{base_uuid}.{image.extension}"
        thumb_key = f"{folder}/{base_uuid}_thumb.{image.extension}"

        await StorageService._put_objects([
            (key, image.content, image.content_type),
            (thumb_key, thumb_content, image.content_type),
        ])

        return (
            StorageService._public_url(key),
            StorageService._public_url(thumb_key),
            image.width,
            image.height,
        )
