"""Optimistic concurrency for BetaDocs and Topos, end to end.

Every mutation of a BetaDocument/TopoDocument goes through `versioned_update`, which
writes behind a `{"_id": ..., "version": <expected>}` filter and bumps `version`.

The *expected* version comes from the client: the editor sends the version it last saw
in an `If-Match` request header, and every successful write answers with the document's
new version in an `ETag` response header, which the editor adopts for its next write. A
mismatch therefore means someone else (another tab or device) changed the document since
this client last saw it, and is reported as a 409 DOCUMENT_VERSION_CONFLICT instead of
silently overwriting their change.

Without an `If-Match` header the expected version falls back to the one this request
itself just read, which still prevents two concurrent requests from interleaving their
read-modify-write cycles, but cannot detect a stale client. That keeps older clients
working during a rolling deploy.

The header plumbing lives in `DocumentVersionMiddleware`; services only ever call
`versioned_update`, `ensure_expected_version` and `record_version`.
"""
from contextvars import ContextVar
from dataclasses import dataclass
from typing import Any, Optional

from fastapi import HTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.time import utcnow

VERSIONED_PATH_PREFIXES = ("/v1/betadocs", "/v1/topos")


@dataclass
class VersionScope:
    expected: Optional[int] = None
    # The document's version once this request is done with it, reported back to the
    # client as `ETag`. Set by every successful write, and by idempotent no-ops (e.g. a
    # retried delete of a section that is already gone) so the client resyncs either way.
    current: Optional[int] = None


_scope: ContextVar[Optional[VersionScope]] = ContextVar("document_version_scope", default=None)


def parse_if_match(value: str) -> int:
    """Accepts `3`, `"3"` and `W/"3"`. Raises ValueError for anything else."""
    value = value.strip()
    if value.startswith("W/"):
        value = value[2:]
    value = value.strip('"')
    version = int(value)
    if version < 0:
        raise ValueError("negative version")
    return version


def expected_version() -> Optional[int]:
    scope = _scope.get()
    return scope.expected if scope else None


def record_version(version: int) -> None:
    scope = _scope.get()
    if scope is not None:
        scope.current = version


def _conflict() -> HTTPException:
    return HTTPException(status_code=409, detail="DOCUMENT_VERSION_CONFLICT")


def ensure_expected_version(doc: Any) -> None:
    """Fails fast when the client's view is already stale. Used before expensive work
    (uploads, video metadata lookups) that would otherwise be wasted on a write that is
    bound to be rejected; `versioned_update` repeats the check atomically anyway."""
    expected = expected_version()
    if expected is not None and expected != doc.version:
        raise _conflict()


async def versioned_update(doc: Any, set_fields: dict) -> None:
    """Writes `set_fields` to `doc` if, and only if, its stored version is still the
    expected one; bumps the version and records it for the response header."""
    expected = expected_version()
    if expected is None:
        expected = doc.version
    elif expected != doc.version:
        raise _conflict()

    result = await type(doc).get_motor_collection().update_one(
        {"_id": doc.id, "version": expected},
        {"$set": {**set_fields, "updated_at": utcnow()}, "$inc": {"version": 1}},
    )
    if result.modified_count == 0:
        raise _conflict()
    doc.version = expected + 1
    record_version(doc.version)


class DocumentVersionMiddleware:
    """Pure ASGI (not BaseHTTPMiddleware), so the scope it sets is visible to the
    endpoint running in the same task. Reads `If-Match` for document routes and adds the
    resulting `ETag` to successful responses."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith(VERSIONED_PATH_PREFIXES):
            await self.app(scope, receive, send)
            return

        version_scope = VersionScope()
        for name, value in scope.get("headers", []):
            if name == b"if-match":
                try:
                    version_scope.expected = parse_if_match(value.decode("latin-1"))
                except ValueError:
                    # Same body shape as the app's HTTPException handler.
                    await _send_json(send, 400, b'{"detail":[{"msg":"INVALID_IF_MATCH","type":"http_error"}]}')
                    return
                break

        async def send_with_etag(message: Message) -> None:
            if (
                message["type"] == "http.response.start"
                and version_scope.current is not None
                and message["status"] < 400
            ):
                headers = list(message.get("headers", []))
                headers.append((b"etag", f'"{version_scope.current}"'.encode("latin-1")))
                message = {**message, "headers": headers}
            await send(message)

        token = _scope.set(version_scope)
        try:
            await self.app(scope, receive, send_with_etag)
        finally:
            _scope.reset(token)


async def _send_json(send: Send, status: int, body: bytes) -> None:
    await send({
        "type": "http.response.start",
        "status": status,
        "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())],
    })
    await send({"type": "http.response.body", "body": body})
