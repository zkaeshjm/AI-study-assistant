from __future__ import annotations

import shutil
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile

from app.core.config import Settings


class StorageManager:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.storage_dir = Path(settings.storage_dir)
        self.upload_dir = Path(settings.upload_dir)
        self.vector_dir = Path(settings.vector_dir)

    def ensure_directories(self) -> None:
        self.storage_dir.mkdir(parents=True, exist_ok=True)
        self.upload_dir.mkdir(parents=True, exist_ok=True)
        self.vector_dir.mkdir(parents=True, exist_ok=True)

    def save_upload(self, upload: UploadFile) -> Path:
        self.ensure_directories()
        safe_name = Path(upload.filename or "document.pdf").name.replace(" ", "_")
        target = self.upload_dir / f"{uuid4().hex}_{safe_name}"
        with target.open("wb") as handle:
            shutil.copyfileobj(upload.file, handle)
        return target
