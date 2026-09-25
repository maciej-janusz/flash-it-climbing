import { describe, it, expect } from 'vitest';
import { extractErrorCode } from './errorParsing';

describe('extractErrorCode', () => {
  it.each([
    [{ detail: [{ msg: 'BETA_NOT_FOUND', type: 'http_error' }] }, 'BETA_NOT_FOUND'],
    [{ detail: 'PLAIN_SLUG' }, 'PLAIN_SLUG'],
    [{ detail: { code: 'REGISTER_USER_ALREADY_EXISTS', reason: '...' } }, 'REGISTER_USER_ALREADY_EXISTS'],
  ])('extracts the slug from %j', (body, expected) => {
    expect(extractErrorCode(body)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    'string body',
    {},
    { detail: [] },
    { detail: [{ loc: ['body'] }] },
    { detail: { reason: 'no code' } },
    { detail: 42 },
  ])('returns undefined for %j', (body) => {
    expect(extractErrorCode(body)).toBeUndefined();
  });
});
