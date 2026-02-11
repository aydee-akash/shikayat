from __future__ import annotations

import uuid

from sqlmodel import Field, SQLModel


class Locality(SQLModel, table=True):
    __tablename__ = "localities"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=100)
    type: str = Field(max_length=20)  # "city", "zone", "ward"
    parent_id: uuid.UUID | None = Field(default=None, foreign_key="localities.id")
