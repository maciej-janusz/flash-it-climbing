import unicodedata

from beanie import PydanticObjectId
from bson.errors import InvalidId
from fastapi import HTTPException


def clean_string(text: str) -> str:
    replacements = {
        'ł': 'l', 'Ł': 'L',
        'ø': 'o', 'Ø': 'O',
        'æ': 'ae', 'Æ': 'AE',
        'ß': 'ss'
    }
    for char, replacement in replacements.items():
        text = text.replace(char, replacement)

    # ą, ć, ę, ś, ż, ź, ń, ó
    nfkd_form = unicodedata.normalize('NFKD', text)
    text = "".join([c for c in nfkd_form if not unicodedata.combining(c)])

    return " ".join(text.split()).lower()

def validate_id(obj_id: str) -> PydanticObjectId:
    try:
        return PydanticObjectId(obj_id)
    except (TypeError, ValueError, InvalidId):
        raise HTTPException(400, "Invalid ObjectId")

def extract_tags(html: str) -> list:
    if not html: return []
    import re
    tags = []
    spans = re.findall(r'<span[^>]*data-type="hashtag"[^>]*>', html)
    for span in spans:
        match = re.search(r'data-id="([^"]+)"', span)
        if match:
            tags.append(match.group(1))
    return tags
