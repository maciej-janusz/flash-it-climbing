from bson.errors import InvalidId
from fastapi import HTTPException
from app.models.betadocs import BetaDocument, BetaItemDocument
from app.models.routebase import RouteDocument
from app.models.users import UserDocument
from pymongo.errors import DuplicateKeyError
from app.schemas.betadocs import BetaCreate, BaseBetaInsert
from app.services.utils import validate_id


class BetaDocsService:
    @staticmethod
    async def get_beta(beta_id: str) -> BetaDocument:
        """Fetch a single beta by its ID."""
        beta_id = validate_id(beta_id)
        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
        await beta.fetch_link("items")
        return beta

    @staticmethod
    async def insert_section(beta_id: str, payload: BaseBetaInsert, user: UserDocument) -> bool:
        """Adds section to the document"""
        beta_id = validate_id(beta_id)

        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
        
        if beta.author_id != user.id:
            raise HTTPException(status_code=403, detail="Access to beta is private")

        # mapping = {
        #     ItemType.MEDIA: RouteMediaDocument,
        #     ItemType.DESC: RouteDescDocument,
        #     ItemType.SCHEME: RouteSchemeDocument
        # }
        # model_class = mapping[payload.item.item_type]
        # item =  model_class(
        #     **payload.item.model_dump()
        # )
        item = BetaItemDocument(
            item_type= payload.item.item_type,
            data= payload.item
        )

        await item.insert()

        if payload.order == -1:
            beta.items.append(item)
        else:
            if len(beta.items) <= payload.order:
                raise HTTPException(status_code=400, detail="Invalid order")
            beta.items.insert(payload.order, item)

        await beta.save()
        return True
    
    @staticmethod
    async def create_beta(beta_info: BetaCreate, user: UserDocument):
        """Creates empty betadocs."""
        try:
            route = await RouteDocument.get(beta_info.route_id)
        except:
            raise HTTPException(status_code=400, detail="Cannot fetch route")

        print(route)
        if route is None:
            raise HTTPException(status_code=400, detail="Route does not exist")
        
        beta = BetaDocument(
            name= beta_info.name,
            route_id= route.id,
            author_id= user.id
        )

        try:
            beta = await beta.insert()
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="Beta already exists")
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid fields") 
        beta_data = dict(beta)
        beta_data['route'] = route.name
        return beta_data
        