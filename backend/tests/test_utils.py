import pytest
from fastapi import HTTPException
from beanie import PydanticObjectId
from app.services.utils import clean_string, validate_id

def test_clean_string():
    # Test replacements for specific characters
    assert clean_string("łŁøØæÆß") == "llooaeaess"
    
    # Test diacritics removal
    assert clean_string("Zażółć gęślą jaźń") == "zazolc gesla jazn"
    
    # Test whitespace trimming and multiple spaces
    assert clean_string("  Hello   World  ") == "hello world"
    
    # Test lowercase conversion
    assert clean_string("UPPERCASE") == "uppercase"
    
    # Mixed scenario
    assert clean_string("  Bądź CZYSTY łabędziu  ") == "badz czysty labedziu"

def test_validate_id_valid():
    # Provide a valid MongoDB ObjectId hex string
    valid_id_str = "6a2fd586a14fedb661c66b6b"
    result = validate_id(valid_id_str)
    assert isinstance(result, PydanticObjectId)
    assert str(result) == valid_id_str

def test_validate_id_invalid_length():
    with pytest.raises(HTTPException) as exc:
        validate_id("invalid-id")
    assert exc.value.status_code == 400
    assert "Invalid ObjectId" in exc.value.detail

def test_validate_id_invalid_chars():
    with pytest.raises(HTTPException) as exc:
        validate_id("z" * 24)
    assert exc.value.status_code == 400
    assert "Invalid ObjectId" in exc.value.detail
