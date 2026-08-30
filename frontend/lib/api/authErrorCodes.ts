export { extractErrorCode } from "./errorParsing";

const AUTH_ERROR_MESSAGE_KEYS: Record<string, string> = {
  LOGIN_BAD_CREDENTIALS: "error_login_bad_credentials",
  LOGIN_USER_NOT_VERIFIED: "error_login_user_not_verified",
  REGISTER_USER_ALREADY_EXISTS: "error_register_user_already_exists",
  REGISTER_INVALID_PASSWORD: "error_register_invalid_password",
  RESET_PASSWORD_BAD_TOKEN: "error_reset_password_bad_token",
  RESET_PASSWORD_INVALID_PASSWORD: "error_reset_password_invalid_password",
  UPDATE_USER_EMAIL_ALREADY_EXISTS: "error_update_email_already_exists",
  UPDATE_USER_INVALID_PASSWORD: "error_update_invalid_password",
  UPDATE_USER_NAME_CHANGE_LIMIT: "name_change_limit_error",
};

/** Maps a backend error slug (from extractErrorCode or an ApiError message) to a
 * translated message, falling back to `fallbackKey` for unrecognized/missing codes. */
export function translateAuthError(
  code: string | undefined,
  t: (key: string) => string,
  fallbackKey: string,
): string {
  const key = code ? AUTH_ERROR_MESSAGE_KEYS[code] : undefined;
  return t(key ?? fallbackKey);
}
