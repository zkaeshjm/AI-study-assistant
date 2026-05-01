from __future__ import annotations

from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.db.models import Document
from app.db.session import get_db
from app.schemas import UploadResponse, UploadResponseDocument
from app.services.storage import StorageManager
from app.services.users import resolve_user

router = APIRouter(tags=["documents"])


@router.post("/upload", response_model=UploadResponse)
def upload_document(
    request: Request,
    file: UploadFile = File(...),
    user_id: UUID | None = Form(default=None),
    db: Session = Depends(get_db),
) -> UploadResponse:
    if not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only PDF files are supported")

    user = resolve_user(db, user_id)
    storage: StorageManager = request.app.state.storage
    rag_service = request.app.state.rag
    saved_path = storage.save_upload(file)
    document_id = uuid4()

    try:
        chunk_count = rag_service.add_document(
            document_id=str(document_id),
            user_id=str(user.id),
            file_name=file.filename or saved_path.name,
            file_path=str(saved_path),
        )
    except Exception as exc:
        if saved_path.exists():
            saved_path.unlink(missing_ok=True)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    document_row = Document(
        id=document_id,
        user_id=user.id,
        file_name=file.filename or saved_path.name,
        file_path=str(saved_path),
    )
    db.add(document_row)
    db.commit()
    db.refresh(document_row)

    return UploadResponse(
        document=UploadResponseDocument(
            id=document_row.id,
            file_name=document_row.file_name,
            file_path=document_row.file_path,
            created_at=document_row.created_at,
            chunk_count=chunk_count,
        ),
        message=f"Indexed {chunk_count} chunks from {document_row.file_name}",
    )


@router.get("/documents", response_model=list[UploadResponseDocument])
def list_documents(request: Request, user_id: UUID | None = None, db: Session = Depends(get_db)) -> list[UploadResponseDocument]:
    user = resolve_user(db, user_id)
    rag_service = request.app.state.rag
    rows = (
        db.query(Document)
        .filter(Document.user_id == user.id)
        .order_by(Document.created_at.desc())
        .all()
    )
    return [
        UploadResponseDocument(
            id=row.id,
            file_name=row.file_name,
            file_path=row.file_path,
            created_at=row.created_at,
            chunk_count=rag_service.document_chunk_count(str(row.id)),
        )
        for row in rows
    ]
