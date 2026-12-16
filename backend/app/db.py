from collections.abc import Generator

from sqlmodel import Session, SQLModel, create_engine

from app.config import settings

# pool_pre_ping checks that a pooled connection is still alive before using it,
# which prevents stale-connection errors after DB restarts or idle periods.
engine = create_engine(settings.DATABASE_URL, echo=False, pool_pre_ping=True)


def create_db_and_tables() -> None:
    """Create any missing database tables registered in SQLModel metadata."""
    # Import models here so SQLModel registers all table definitions before create_all.
    import app.models  # noqa: F401

    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    """FastAPI dependency that provides a per-request SQLModel database session."""
    with Session(engine) as session:
        yield session
