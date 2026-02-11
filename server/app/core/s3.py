"""MinIO / S3 storage client for media uploads."""

import boto3
from botocore.exceptions import ClientError

from app.config import settings

_client = None
_public_client = None


def get_s3_client():
    global _client
    if _client is None:
        _client = boto3.client(
            "s3",
            endpoint_url=settings.S3_ENDPOINT,
            aws_access_key_id=settings.S3_ACCESS_KEY,
            aws_secret_access_key=settings.S3_SECRET_KEY,
            region_name="us-east-1",
        )
        # Ensure bucket exists
        try:
            _client.head_bucket(Bucket=settings.S3_BUCKET)
        except ClientError:
            _client.create_bucket(Bucket=settings.S3_BUCKET)
    return _client


def _get_public_client():
    """Client configured with public endpoint for generating browser-accessible URLs."""
    global _public_client
    if _public_client is None:
        endpoint = settings.S3_PUBLIC_ENDPOINT or settings.S3_ENDPOINT
        _public_client = boto3.client(
            "s3",
            endpoint_url=endpoint,
            aws_access_key_id=settings.S3_ACCESS_KEY,
            aws_secret_access_key=settings.S3_SECRET_KEY,
            region_name="us-east-1",
        )
    return _public_client


def upload_file(file_obj, key: str, content_type: str) -> None:
    client = get_s3_client()
    client.upload_fileobj(
        file_obj,
        settings.S3_BUCKET,
        key,
        ExtraArgs={"ContentType": content_type},
    )


def generate_presigned_url(key: str, expires_in: int = 3600) -> str:
    client = _get_public_client()
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.S3_BUCKET, "Key": key},
        ExpiresIn=expires_in,
    )
