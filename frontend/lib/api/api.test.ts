import { describe, it, expect, vi, afterEach } from 'vitest';
import { api, ApiError, normalizeId, onUnauthorized, BASE } from './api';

function mockFetch(status: number, body?: unknown, statusText = 'Status Text') {
  const res = {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: body === undefined ? vi.fn(async () => { throw new SyntaxError('no json'); }) : vi.fn(async () => body),
  };
  const fetchMock = vi.fn(async () => res as unknown as Response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (err) {
    return err as ApiError;
  }
  throw new Error('expected the request to fail');
}

describe('api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('leaves Content-Type to the browser for multipart uploads', async () => {
    const fetchMock = mockFetch(200, {});
    const body = new FormData();
    body.append('file', new Blob(['x']), 'a.png');

    await api('/v1/upload', { method: 'PUT', body });

    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.headers).toEqual({});
    expect(init.body).toBe(body);
  });

  it('sends JSON with credentials to BASE + path and returns the response', async () => {
    const fetchMock = mockFetch(200, { ok: true });

    const res = await api('/v1/things', { method: 'POST', headers: { 'X-Extra': '1' } });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/v1/things`, expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Extra': '1' },
    }));
  });

  it.each([
    ['a plain string detail', { detail: 'ROUTE_NOT_FOUND' }, 'ROUTE_NOT_FOUND'],
    ['the wrapped slug array', { detail: [{ msg: 'INVALID_INSTAGRAM_URL', type: 'http_error' }] }, 'INVALID_INSTAGRAM_URL'],
    ['a pydantic error with loc', { detail: [{ msg: 'field required', loc: ['body', 'name'] }, { msg: 'too long' }] }, 'body.name: field required, too long'],
    ['a fastapi-users {code, reason} object', { detail: { code: 'LOGIN_BAD_CREDENTIALS', reason: 'Bad credentials' } }, 'LOGIN_BAD_CREDENTIALS'],
    ['a top-level message', { message: 'Boom' }, 'Boom'],
  ])('throws ApiError with the message from %s', async (_label, body, expected) => {
    mockFetch(400, body);

    const err = await errorOf(api('/v1/x'));

    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.message).toBe(expected);
  });

  it('falls back to statusText when the error body is not JSON', async () => {
    mockFetch(502, undefined, 'Bad Gateway');

    const err = await errorOf(api('/v1/x'));

    expect(err.status).toBe(502);
    expect(err.message).toBe('Bad Gateway');
  });

  it('notifies unauthorized listeners on 401, except for the /auth/users/me probe', async () => {
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);

    mockFetch(401, { detail: 'Unauthorized' });
    await errorOf(api('/auth/users/me'));
    expect(listener).not.toHaveBeenCalled();

    await errorOf(api('/v1/betadocs/beta'));
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    await errorOf(api('/v1/betadocs/beta'));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not notify unauthorized listeners on other errors', async () => {
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);
    mockFetch(403, { detail: 'FORBIDDEN' });

    await errorOf(api('/v1/x'));

    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
});

describe('normalizeId', () => {
  it('copies a Mongo _id into id', () => {
    expect(normalizeId({ _id: 'abc', name: 'x' })).toEqual({ _id: 'abc', id: 'abc', name: 'x' });
  });

  it('keeps an existing id over _id', () => {
    expect(normalizeId({ id: 'keep', _id: 'other' }).id).toBe('keep');
  });

  it('stringifies non-string ids and defaults to an empty string', () => {
    expect(normalizeId({ id: 42 }).id).toBe('42');
    expect(normalizeId({ name: 'no id' }).id).toBe('');
  });
});
