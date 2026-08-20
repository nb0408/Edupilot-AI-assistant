from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    institution = Column(String, nullable=True)
    subject = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    documents = relationship("Document", back_populates="teacher")
    generated_content = relationship("GeneratedContent", back_populates="teacher")


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    teacher_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    filename = Column(String, nullable=False)
    file_type = Column(String, nullable=False)
    page_count = Column(Integer, nullable=True)
    upload_date = Column(DateTime, default=utcnow)

    teacher = relationship("User", back_populates="documents")
    generated_content = relationship("GeneratedContent", back_populates="document")

    # Chunk text + embeddings are NOT stored here — they live entirely in Chroma
    # (see vector_store.py), keyed by document_id in metadata. This keeps SQLite
    # purely relational and avoids a two-database sync problem: one delete call to
    # Chroma removes a document's chunks and vectors together, with nothing left
    # behind to go stale in SQLite.


class Concept(Base):
    """A single concept extracted from one document by the Gemini concept-extraction
    pass (see concept_service.py). Multiple Concept rows across different documents
    can represent 'the same' idea — cross-document linking is done at the
    ConceptRelation level via name matching, not by merging rows, so each concept
    still remembers exactly which document (and teacher) it came from."""

    __tablename__ = "concepts"

    id = Column(Integer, primary_key=True, index=True)
    teacher_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False, index=True)
    name = Column(String, nullable=False, index=True)
    normalized_name = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    document = relationship("Document")


class ConceptRelation(Base):
    """A directed edge between two concepts, forming the cross-document knowledge
    graph. Two kinds of edges exist:
      - within-document edges (relation_type = 'prerequisite' | 'builds_on' | 'related'),
        extracted by Gemini while reading a single document, cross_document=False.
      - cross-document edges (relation_type = 'same_concept'), created by our own
        name-matching after each upload — no extra Gemini call needed — connecting a
        newly-uploaded document's concepts to matching concepts already on file for
        the same teacher, cross_document=True.
    """

    __tablename__ = "concept_relations"

    id = Column(Integer, primary_key=True, index=True)
    teacher_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    source_concept_id = Column(Integer, ForeignKey("concepts.id"), nullable=False, index=True)
    target_concept_id = Column(Integer, ForeignKey("concepts.id"), nullable=False, index=True)
    relation_type = Column(String, nullable=False)
    cross_document = Column(Integer, nullable=False, default=0)  # 0/1 (SQLite has no bool)
    created_at = Column(DateTime, default=utcnow)

    source_concept = relationship("Concept", foreign_keys=[source_concept_id])
    target_concept = relationship("Concept", foreign_keys=[target_concept_id])


class GeneratedContent(Base):
    __tablename__ = "generated_content"

    id = Column(Integer, primary_key=True, index=True)
    teacher_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=True)
    content_type = Column(String, nullable=False)
    topic = Column(String, nullable=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utcnow)

    teacher = relationship("User", back_populates="generated_content")
    document = relationship("Document", back_populates="generated_content")
