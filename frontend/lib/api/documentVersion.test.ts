import { describe, it, expect, vi, afterEach } from 'vitest';
import { ApiError, BASE } from './api';
import { documentWrite, getDocumentVersion, parseEtagVersion, setDocumentVersion, clearDocumentVersion } from './documentVersion';

function mockFetch(status: number, etag: string | null, body: unknown = {}) {
  const res = {
    ok: status >= 200 && status < 300,
    status,
    statusText: 'x',
    headers: new Headers(etag ? { ETag: etag } : {}),
    json: vi.fn(async () => body),
  };
  const fetchMock = vi.fn(async () => res as unknown as Response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const sentHeaders = (fetchMock: ReturnType<typeof mockFetch>) =>
  ((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers) as Record<string, string>;

describe('documentVersion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearDocumentVersion('d1');
  });

  it('parses strong, weak and bare ETags', () => {
    expect(parseEtagVersion('"3"')).toBe(3);
    expect(parseEtagVersion('W/"12"')).toBe(12);
    expect(parseEtagVersion('7')).toBe(7);
    expect(parseEtagVersion('"abc"')).toBeUndefined();
    expect(parseEtagVersion(null)).toBeUndefined();
  });

  it('sends the known version as If-Match and adopts the one the server answers with', async () => {
    setDocumentVersion('d1', 4);
    const fetchMock = mockFetch(204, '"5"');

    await documentWrite('d1', '/v1/betadocs/name/d1', { method: 'PUT', body: '{}' });

    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/v1/betadocs/name/d1`, expect.anything());
    expect(sentHeaders(fetchMock)['If-Match']).toBe('"4"');
    expect(getDocumentVersion('d1')).toBe(5);
  });

  it('sends no If-Match while the version is unknown', async () => {
    const fetchMock = mockFetch(200, null);
    await documentWrite('d1', '/v1/topos/d1/section', { method: 'POST', body: '{}' });
    expect(sentHeaders(fetchMock)).not.toHaveProperty('If-Match');
    expect(getDocumentVersion('d1')).toBeUndefined();
  });

  it('keeps the version unchanged when the write is rejected', async () => {
    setDocumentVersion('d1', 4);
    mockFetch(409, null, { detail: [{ msg: 'DOCUMENT_VERSION_CONFLICT', type: 'http_error' }] });

    await expect(documentWrite('d1', '/v1/topos/d1/name', { method: 'PUT' })).rejects.toBeInstanceOf(ApiError);
    expect(getDocumentVersion('d1')).toBe(4);
  });
});
