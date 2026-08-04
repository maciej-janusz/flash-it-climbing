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

                # Apply S3 lifecycle policy automatically
                lifecycle_configuration = {
                    'Rules': [
                        {
                            'ID': 'AbortIncompleteMultipartUploads',
                            'Status': 'Enabled',
                            'Filter': {'Prefix': ''},
                            'AbortIncompleteMultipartUpload': {'DaysAfterInitiation': 1}
                        },
                        {
                            'ID': 'ExpireTemporaryFiles',
                            'Status': 'Enabled',
                            'Filter': {'Prefix': 'temp/'},
                            'Expiration': {'Days': 1}
                        }
                    ]
                }
                client.put_bucket_lifecycle_configuration(
                    Bucket=settings.s3_bucket_name,
                    LifecycleConfiguration=lifecycle_configuration
                )
                logger.info(f"Lifecycle policy applied to bucket '{settings.s3_bucket_name}'.")
            except Exception as e:
                logger.error(f"Error initializing bucket '{settings.s3_bucket_name}': {e}", exc_info=True)
        
        await anyio.to_thread.run_sync(_init)

    @staticmethod
    async def upload_file(file: UploadFile, folder: str = "media") -> str:
        """Uploads a file to S3 and returns its public URL."""
        settings = get_settings()
        client = StorageService._get_client()
        file_ext = file.filename.split(".")[-1] if "." in file.filename else ""
        unique_name = f"{folder}/{uuid.uuid4()}.{file_ext}" if file_ext else f"{folder}/{uuid.uuid4()}"
        
        file_content = await file.read()
        
        if file.content_type and file.content_type.startswith("image/") and file.content_type != "image/svg+xml":
            from app.services.image import ImageProcessor
            file_content, _, _ = ImageProcessor.process_and_resize(file_content)
        
        def _upload():
            try:
                client.put_object(
                    Bucket=settings.s3_bucket_name,
                    Key=unique_name,
                    Body=file_content,
                    ContentType=file.content_type
                )
            except Exception as e:
                logger.error(f"S3 Upload failed for key {unique_name}: {e}", exc_info=True)
                raise HTTPException(status_code=500, detail="S3 Upload failed")
        
        await anyio.to_thread.run_sync(_upload)
        return f"{settings.s3_public_url}/{settings.s3_bucket_name}/{unique_name}"

    @staticmethod
    async def upload_image(file: UploadFile, folder: str = "media") -> tuple[str, int, int]:
        """Uploads an image, processes it, and returns the URL, width, and height."""
        if not file.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="File must be an image")
        settings = get_settings()
        max_bytes = settings.s3_max_file_size_mb * 1024 * 1024
        if file.size and file.size > max_bytes:
            raise HTTPException(status_code=413, detail=f"File is too large (max {settings.s3_max_file_size_mb} MB)")
        
        client = StorageService._get_client()
        file_ext = file.filename.split(".")[-1] if "." in file.filename else ""
        unique_name = f"{folder}/{uuid.uuid4()}.{file_ext}" if file_ext else f"{folder}/{uuid.uuid4()}"
        
        file_content = await file.read()
        if len(file_content) > max_bytes:
            raise HTTPException(status_code=413, detail=f"File is too large (max {settings.s3_max_file_size_mb} MB)")
        
        file_content, width, height = ImageProcessor.process_and_resize(file_content)
        
        def _upload():
            try:
                client.put_object(
                    Bucket=settings.s3_bucket_name,
                    Key=unique_name,
                    Body=file_content,
                    ContentType=file.content_type
                )
            except Exception as e:
                logger.error(f"S3 Upload image failed for key {unique_name}: {e}", exc_info=True)
                raise HTTPException(status_code=500, detail="S3 Upload failed")
        
        await anyio.to_thread.run_sync(_upload)
        return f"{settings.s3_public_url}/{settings.s3_bucket_name}/{unique_name}", width, height

    @staticmethod
    async def delete_file(file_url: str):
        """Deletes a file from S3 using its public URL."""
        settings = get_settings()
        client = StorageService._get_client()
        prefix = f"{settings.s3_public_url}/{settings.s3_bucket_name}/"
        if not file_url.startswith(prefix):
            raise HTTPException(status_code=400, detail="Invalid file URL for this storage bucket")
            
        key = file_url[len(prefix):]
        
        def _delete():
            try:
                client.delete_object(Bucket=settings.s3_bucket_name, Key=key)
            except Exception as e:
                logger.error(f"S3 Delete failed for key {key}: {e}", exc_info=True)
                raise HTTPException(status_code=500, detail="S3 Delete failed")
                
        await anyio.to_thread.run_sync(_delete)

    @staticmethod
    async def upload_image_and_thumbnail(file: UploadFile, folder: str = "media") -> tuple[str, str, int, int]:
        """Uploads an image, processes it, generates a thumbnail, and returns URLs and dimensions."""
        if not file.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="File must be an image")
        settings = get_settings()
        max_bytes = settings.s3_max_file_size_mb * 1024 * 1024
        if file.size and file.size > max_bytes:
            raise HTTPException(status_code=413, detail=f"File is too large (max {settings.s3_max_file_size_mb} MB)")
        
        client = StorageService._get_client()
        file_ext = file.filename.split(".")[-1] if "." in file.filename else ""
        
        base_uuid = uuid.uuid4()
        unique_name = f"{folder}/{base_uuid}.{file_ext}" if file_ext else f"{folder}/{base_uuid}"
        thumb_name = f"{folder}/{base_uuid}_thumb.{file_ext}" if file_ext else f"{folder}/{base_uuid}_thumb"
        
        file_content = await file.read()
        if len(file_content) > max_bytes:
            raise HTTPException(status_code=413, detail=f"File is too large (max {settings.s3_max_file_size_mb} MB)")
        
        from app.services.image import ImageProcessor
        main_content, width, height = ImageProcessor.process_and_resize(file_content)
        thumb_content = ImageProcessor.create_thumbnail(file_content, max_size=400)
        
        def _upload():
            try:
                client.put_object(
                    Bucket=settings.s3_bucket_name,
                    Key=unique_name,
                    Body=main_content,
                    ContentType=file.content_type
                )
                client.put_object(
                    Bucket=settings.s3_bucket_name,
                    Key=thumb_name,
                    Body=thumb_content,
                    ContentType=file.content_type
                )
            except Exception as e:
                logger.error(f"S3 Upload image+thumb failed for key {unique_name}: {e}", exc_info=True)
                raise HTTPException(status_code=500, detail="S3 Upload failed")
        
        await anyio.to_thread.run_sync(_upload)
        
        main_url = f"{settings.s3_public_url}/{settings.s3_bucket_name}/{unique_name}"
        thumb_url = f"{settings.s3_public_url}/{settings.s3_bucket_name}/{thumb_name}"
        
        return main_url, thumb_url, width, height
