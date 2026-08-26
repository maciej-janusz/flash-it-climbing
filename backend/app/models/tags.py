from pydantic import Field
from app.models.utils import BaseDocument


class TagDocument(BaseDocument):
    """A tag in the shared vocabulary, keyed by its own slug.
    """

    id: str = Field(..., description="Stable slug, e.g. 'heel-hook'")
    category: str = Field(..., description="Category, e.g. formation, style")
    translations: dict[str, str] = Field(default_factory=dict, description="Translations e.g. {'pl': 'Przewieszenie', 'en': 'Overhang'}")

    class Settings:
        name = "tags"
