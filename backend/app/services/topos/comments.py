from app.models.topos import TopoDocument
from app.models.comments import TopoComment
from app.services.comments import GenericCommentsService


class ToposCommentsService(GenericCommentsService):
    comment_model = TopoComment
    parent_model = TopoDocument
    parent_field = "topo_id"
    not_found_label = "Topo"
