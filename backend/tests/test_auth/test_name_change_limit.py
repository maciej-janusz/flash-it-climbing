import pytest
from datetime import datetime, timedelta, timezone
from httpx import AsyncClient
from app.models.users import UserDocument, UserNameHistory

@pytest.mark.asyncio
async def test_name_change_limit_and_history(auth_client: AsyncClient, test_user: UserDocument):
    # Initial state
    assert test_user.full_name == "Test User"

    # Change 1
    res = await auth_client.patch("/auth/users/me", json={"full_name": "Name One"})
    assert res.status_code == 200

    # Change 2
    res = await auth_client.patch("/auth/users/me", json={"full_name": "Name Two"})
    assert res.status_code == 200

    # Change 3
    res = await auth_client.patch("/auth/users/me", json={"full_name": "Name Three"})
    assert res.status_code == 200

    # Verify history has 3 entries
    history_count = await UserNameHistory.find(UserNameHistory.user_id == test_user.id).count()
    assert history_count == 3

    # Attempt Change 4 (should fail with 400)
    res = await auth_client.patch("/auth/users/me", json={"full_name": "Name Four"})
    assert res.status_code == 400
    data = res.json()
    detail = data["detail"]
    if isinstance(detail, list):
        assert "You can only change your name 3 times per month" in detail[0]["msg"]
    else:
        assert "You can only change your name 3 times per month" in detail

    # Updating other fields (e.g. height) should still succeed
    res = await auth_client.patch("/auth/users/me", json={"height": 180})
    assert res.status_code == 200

@pytest.mark.asyncio
async def test_name_change_limit_resets_after_30_days(auth_client: AsyncClient, test_user: UserDocument):
    # Insert 3 old history records (older than 30 days)
    old_date = datetime.now(timezone.utc) - timedelta(days=31)
    for i in range(3):
        await UserNameHistory(
            user_id=test_user.id,
            old_full_name=f"Old Name {i}",
            new_full_name=f"New Name {i}",
            changed_at=old_date
        ).insert()

    # Changing name now should succeed because old changes are out of the 30-day window
    res = await auth_client.patch("/auth/users/me", json={"full_name": "Fresh Name"})
    assert res.status_code == 200
