import requests
import json
import uuid

base_url = "http://localhost:8000"

email = f"test_patch_{uuid.uuid4()}@example.com"
pw = "Password123!"
reg_data = {
    "email": email,
    "password": pw,
    "first_name": "Test",
    "last_name": "User"
}

print(f"Registering {email}...")
res = requests.post(f"{base_url}/auth/register", json=reg_data)
print("Register status:", res.status_code)

print("Logging in...")
res = requests.post(
    f"{base_url}/auth/jwt/login", 
    data={"username": email, "password": pw},
    headers={"Content-Type": "application/x-www-form-urlencoded"}
)
print("Login status:", res.status_code)
cookies = res.cookies

# Try PATCH with profile setup data
patch_data = {
    "height": 180,
    "birth_year": 1995,
    "gender": "male",
    "sport_level": {
        "os": "6a",
        "rp": "6b",
        "flash": "6a+"
    },
    "boulder_level": {
        "rp": "6A",
        "flash": "6A+"
    },
    "route_preferences": [],
    "is_profile_completed": True
}

print("Patching profile...")
res = requests.patch(f"{base_url}/auth/users/me", json=patch_data, cookies=cookies)
print("PATCH status:", res.status_code)
print("PATCH text:", res.text)

print("Getting current user after patch...")
res_me = requests.get(f"{base_url}/auth/users/me", cookies=cookies)
print("GET /me status:", res_me.status_code)
print("GET /me text:", res_me.text)

