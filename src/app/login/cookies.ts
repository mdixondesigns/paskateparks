// Short-lived, httpOnly cookies used only while signing in.

/** Address the code was sent to. Path /login. */
export const EMAIL_COOKIE = "signin-email";
/** One-time token from the emailed link. Path /auth. */
export const TOKEN_COOKIE = "signin-token";
/** Photo or amenity page to return to after signing in. Path /. */
export const NEXT_COOKIE = "signin-next";
