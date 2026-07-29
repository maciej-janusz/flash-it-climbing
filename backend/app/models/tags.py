from pydantic import Field
from app.models.utils import BaseDocument

class TagDocument(BaseDocument):
    category: str = Field(..., description="Category, e.g. formation, style")
    translations: dict[str, str] = Field(default_factory=dict, description="Translations e.g. {'pl': 'Okap', 'en': 'Overhang'}")

    class Settings:
        name = "tags"
