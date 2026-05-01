from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.db.models import User

DEMO_EMAIL = "demo@local"
DEMO_NAME = "Demo Student"


def get_or_create_demo_user(db: Session) -> User:
    user = db.query(User).filter(User.email == DEMO_EMAIL).one_or_none()
    if user is None:
        user = User(name=DEMO_NAME, email=DEMO_EMAIL)
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def resolve_user(db: Session, user_id: UUID | None) -> User:
    if user_id is not None:
        user = db.get(User, user_id)
        if user is not None:
            return user
    return get_or_create_demo_user(db)
