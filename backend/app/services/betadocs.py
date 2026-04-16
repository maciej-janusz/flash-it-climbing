from bson.errors import InvalidId
from fastapi import HTTPException
from app.models.betadocs import BetaDocument
from app.models.routebase import RouteDocument
from app.models.users import UserDocument
from pymongo.errors import DuplicateKeyError
from app.schemas.betadocs import BetaCreate, SectionInsert, SectionDelete, BetaSetName
from app.services.utils import validate_id


class BetaDocsService:
    @staticmethod
    async def get_beta(beta_id: str) -> BetaDocument:
        """Fetch a single beta by its ID."""
        beta_id = validate_id(beta_id)
        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")

        return beta

    @staticmethod
    async def insert_section(beta_id: str, payload: SectionInsert, user: UserDocument):
        """Adds section to the document"""
        beta_id = validate_id(beta_id)

        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
        
        if beta.author_id != user.id:
            raise HTTPException(status_code=403, detail="Access to beta is private")

        if payload.order == -1:
            beta.items.append(payload.data)
        else:
            if len(beta.items) <= payload.order:
                raise HTTPException(status_code=400, detail="Invalid order")
            beta.items.insert(payload.order, payload.data)

        await beta.save()
        return None

    @staticmethod
    async def delete_section(beta_id: str, payload: SectionDelete, user: UserDocument):
        """Adds section to the document"""
        beta_id = validate_id(beta_id)

        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")

        if beta.author_id != user.id:
            raise HTTPException(status_code=403, detail="Access to beta is private")

        if len(beta.items) <= payload.order:
            raise HTTPException(status_code=400, detail="Invalid order")
        beta.items.pop(payload.order)

        await beta.save()
        return None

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
            raise HTTPException(status_code=400, detail="Beta with this name already exists in the route")
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid fields") 
        beta_data = dict(beta)
        beta_data['route'] = route.name
        return beta_data


    @staticmethod
    async def delete_beta(beta_id: str, user: UserDocument):
        """Deletes a beta by its ID."""
        beta_id = validate_id(beta_id)

        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")

        if beta.author_id != user.id:
            raise HTTPException(status_code=403, detail="Access to beta is private")

        await beta.delete()
        return None

    @staticmethod
    async def update_name(beta_id: str, payload: BetaSetName, user: UserDocument):
        """Updates name of the beta"""
        beta_id = validate_id(beta_id)

        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")

        if beta.author_id != user.id:
            raise HTTPException(status_code=403, detail="Access to beta is private")

        beta.name = payload.name
        try:
            await beta.save()
        except Exception:
            raise HTTPException(status_code=400, detail="Beta with this name already exists in the route")
        return None