import asyncio
import os
import sys

# Add backend directory to sys.path so we can import app
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import get_settings
from app.db.mongo import create_client, init_beanie_for_models
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.models.users import UserDocument
from app.models.likes import BetaLike, TopoLike
from app.models.chat import Conversation, Message
from app.models.routebase import RouteDocument, CragDocument, CountryDocument

async def migrate_authors():
    settings = get_settings()
    client = create_client()
    db = client[settings.mongo_db]

    await init_beanie_for_models(db, [
        RouteDocument, CragDocument, CountryDocument, UserDocument, 
        BetaDocument, TopoDocument, BetaLike, TopoLike, Conversation, Message
    ])
    
    print("Starting migration...")
    
    # Pre-fetch all users to avoid querying in a loop
    users = await UserDocument.find_all().to_list()
    user_map = {str(u.id): u for u in users}
    
    # Use raw PyMongo to avoid ValidationError on fetch
    beta_collection = BetaDocument.get_motor_collection()
    topo_collection = TopoDocument.get_motor_collection()
    
    beta_count = 0
    async for beta in beta_collection.find({}):
        author_id_str = str(beta.get("author_id"))
        author = user_map.get(author_id_str)
        if author:
            new_name = f"{author.first_name} {author.last_name}"
            await beta_collection.update_one(
                {"_id": beta["_id"]},
                {"$set": {"author_name": new_name, "author_picture": author.picture}}
            )
            beta_count += 1
            
    print(f"Updated {beta_count} BetaDocuments.")
    
    topo_count = 0
    async for topo in topo_collection.find({}):
        author_id_str = str(topo.get("author_id"))
        author = user_map.get(author_id_str)
        if author:
            new_name = f"{author.first_name} {author.last_name}"
            await topo_collection.update_one(
                {"_id": topo["_id"]},
                {"$set": {"author_name": new_name, "author_picture": author.picture}}
            )
            topo_count += 1
            
    print(f"Updated {topo_count} TopoDocuments.")
    
    print("Migration completed.")
    client.close()

if __name__ == "__main__":
    asyncio.run(migrate_authors())
