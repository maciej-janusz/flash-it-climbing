from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter
from slowapi.middleware import SlowAPIMiddleware
from starlette.middleware.sessions import SessionMiddleware

from app.core.config import Settings
from app.services.doc_versioning import DocumentVersionMiddleware

DOCS_PATHS = ("/docs", "/redoc", "/openapi.json")

def setup_middlewares(app: FastAPI, settings: Settings, limiter: Limiter) -> None:
    app.state.limiter = limiter
    # Added first so it is the innermost middleware, sharing the endpoint's task —
    # that is what lets services report the new document version back as `ETag`.
    app.add_middleware(DocumentVersionMiddleware)
    app.add_middleware(SlowAPIMiddleware)

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        # The API only ever returns JSON, so nothing it serves should be able to load
        # subresources or be framed — the strictest possible policy is also the correct
        # one. The interactive docs are the one exception: they are an HTML page that
        # pulls in its own scripts, and they exist in development only.
        if not request.url.path.startswith(DOCS_PATHS):
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        # The editor reads the document's new version from this header after every save.
        expose_headers=["ETag"],
    )

    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.auth_secret,
        https_only=settings.is_production,
        same_site="lax",
    )
