from pydantic import BaseModel


class TraitOptionOut(BaseModel):
    """Public trait option returned by GET /api/traits (never includes prompt fragments)."""

    id: str
    label: str
    conflicts: list[str]


class TraitCategoryOut(BaseModel):
    """Trait category with selection bounds and translated options."""

    id: str
    label: str
    min: int
    max: int
    options: list[TraitOptionOut]


class TraitsResponse(BaseModel):
    """Response shape for GET /api/traits."""

    categories: list[TraitCategoryOut]
    max_total: int
