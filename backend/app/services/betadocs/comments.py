from app.models.betadocs import BetaDocument
from app.models.comments import BetaComment
from app.services.comments import GenericCommentsService


class BetaDocsCommentsService(GenericCommentsService):
    comment_model = BetaComment
    parent_model = BetaDocument
    parent_field = "beta_id"
    not_found_label = "Beta"
