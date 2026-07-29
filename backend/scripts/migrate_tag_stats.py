import asyncio
import os
import sys

# Add backend directory to sys.path so we can import app modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import get_settings
from motor.motor_asyncio import AsyncIOMotorClient

async def main():
    settings = get_settings()
    client = AsyncIOMotorClient(settings.mongo_uri)
    db = client[settings.mongo_db]
    routes_collection = db["routes"]
    
    cursor = routes_collection.find({"tag_stats": {"$type": "array"}})
    migrated_count = 0
    
    async for route in cursor:
        old_stats = route.get("tag_stats", [])
        new_stats = {}
        for stat in old_stats:
            tag_id_str = str(stat.get("tag_id"))
            count = stat.get("count", 0)
            if tag_id_str and count:
                new_stats[tag_id_str] = count
                
        await routes_collection.update_one(
            {"_id": route["_id"]},
            {"$set": {"tag_stats": new_stats}}
        )
        migrated_count += 1
        
    print(f"Migrated {migrated_count} routes' tag_stats to dictionary format.")
    client.close()

if __name__ == "__main__":
    asyncio.run(main())
