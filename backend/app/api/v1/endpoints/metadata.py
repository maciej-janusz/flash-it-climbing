from fastapi import APIRouter, Header
from typing import Optional, List
from app.models.tags import TagDocument
from app.schemas.metadata import TagOut

router = APIRouter()

@router.get("/tags", response_model=List[TagOut], tags=["metadata"])
async def get_tags(accept_language: Optional[str] = Header(default="en")):
    lang = accept_language[:2] if accept_language else "en"
    tags = await TagDocument.find_all().to_list()
    
    result = []
    for t in tags:
        name = t.translations.get(lang, t.translations.get("en", "Unknown"))
        result.append(TagOut(id=str(t.id), name=name, category=t.category))
        
    return result
