import { describe, it, expect } from 'vitest';
import { translateAuthError } from './authErrorCodes';

const t = (key: string) => `t:${key}`;

describe('translateAuthError', () => {
  it('maps known backend codes to their message key', () => {
    expect(translateAuthError('LOGIN_BAD_CREDENTIALS', t, 'login_error')).toBe('t:error_login_bad_credentials');
    expect(translateAuthError('UPDATE_USER_NAME_CHANGE_LIMIT', t, 'x')).toBe('t:name_change_limit_error');
  });

  it('falls back for unknown or missing codes', () => {
    expect(translateAuthError('SOMETHING_NEW', t, 'login_error')).toBe('t:login_error');
    expect(translateAuthError(undefined, t, 'login_error')).toBe('t:login_error');
  });
});
