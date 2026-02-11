from __future__ import annotations

import uuid

from sqlmodel import Field, SQLModel


class Category(SQLModel, table=True):
    __tablename__ = "categories"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=100)
    name_hi: str = Field(default="", max_length=100)
    responsible_role: str = Field(max_length=50)  # Which officer role handles this
    parent_id: uuid.UUID | None = Field(default=None, foreign_key="categories.id")
