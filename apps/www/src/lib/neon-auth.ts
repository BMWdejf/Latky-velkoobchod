import "server-only";

/**
 * Minimal client for the Neon Auth (Better Auth) REST API.
 * The session is kept as the upstream cookies, stored in one httpOnly cookie
 * on our own domain and forwarded on every session check.
 */

export const ADMIN_SESSION_COOKIE = "admin_session";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role?: string;
};

export type SignInResult =
  | { status: "ok"; cookie: string; user: AuthUser }
  | { status: "invalid" }
  /** The password is right but the e-mail address is not verified yet. */
  | { status: "unverified" }
  | { status: "unavailable" };

const toAuthUser = (user: AuthUser): AuthUser => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
});

const authBaseUrl = (): string | null => {
  const url = process.env.NEON_AUTH_BASE_URL;
  return url ? url.replace(/\/+$/, "") : null;
};

/** Signs in with email and password and returns the upstream session cookies. */
export const signInWithEmail = async (
  email: string,
  password: string,
  origin: string,
): Promise<SignInResult> => {
  const base = authBaseUrl();
  if (!base) {
    return { status: "unavailable" };
  }

  try {
    const response = await fetch(`${base}/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
      },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });

    if (response.status === 403) {
      const body = (await response.json().catch(() => null)) as {
        code?: string;
      } | null;
      return body?.code === "EMAIL_NOT_VERIFIED"
        ? { status: "unverified" }
        : { status: "invalid" };
    }
    if (response.status === 401) {
      return { status: "invalid" };
    }
    if (!response.ok) {
      return { status: "unavailable" };
    }

    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .filter((pair): pair is string => Boolean(pair))
      .join("; ");
    const body = (await response.json()) as { user?: AuthUser };

    if (!cookie || !body.user) {
      return { status: "invalid" };
    }

    return {
      status: "ok",
      cookie,
      user: toAuthUser(body.user),
    };
  } catch {
    return { status: "unavailable" };
  }
};

/** Returns the signed-in user for the given upstream cookies, or null. */
export const getUserForCookie = async (
  cookie: string,
  origin: string,
): Promise<AuthUser | null> => {
  const base = authBaseUrl();
  if (!base) {
    return null;
  }

  try {
    const response = await fetch(`${base}/get-session`, {
      headers: { Cookie: cookie, Origin: origin },
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const body = (await response.json()) as { user?: AuthUser } | null;
    if (!body?.user) {
      return null;
    }

    return toAuthUser(body.user);
  } catch {
    return null;
  }
};

export type SignUpResult =
  | { status: "ok"; userId: string }
  | { status: "exists" }
  | { status: "invalid" }
  | { status: "unavailable" };

/**
 * Creates an account with e-mail and password. The session that Neon Auth
 * may start is thrown away: the customer signs in only after approval.
 */
export const signUpWithEmail = async (
  input: { name: string; email: string; password: string },
  origin: string,
): Promise<SignUpResult> => {
  const base = authBaseUrl();
  if (!base) {
    return { status: "unavailable" };
  }

  try {
    const response = await fetch(`${base}/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(input),
      cache: "no-store",
    });

    if (response.status === 422 || response.status === 409) {
      return { status: "exists" };
    }
    if (response.status === 400) {
      return { status: "invalid" };
    }
    if (!response.ok) {
      return { status: "unavailable" };
    }

    const body = (await response.json()) as { user?: { id?: string } } | null;
    const userId = body?.user?.id;
    return userId ? { status: "ok", userId } : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
};

export type PasswordResetRequestResult = { status: "sent" | "unavailable" };

/**
 * Asks Neon Auth to e-mail a reset link. The link leads back to `redirectTo`
 * with `?token=`. The answer is the same for unknown e-mails, so nothing is
 * revealed. Better Auth renamed the route (`forget-password` ->
 * `request-password-reset`), so the newer one is tried first.
 */
export const requestPasswordReset = async (
  email: string,
  redirectTo: string,
  origin: string,
): Promise<PasswordResetRequestResult> => {
  const base = authBaseUrl();
  if (!base) {
    return { status: "unavailable" };
  }

  for (const route of ["request-password-reset", "forget-password"]) {
    try {
      const response = await fetch(`${base}/${route}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ email, redirectTo }),
        cache: "no-store",
      });
      if (response.ok) {
        return { status: "sent" };
      }
      if (response.status !== 404) {
        return { status: "unavailable" };
      }
    } catch {
      return { status: "unavailable" };
    }
  }
  return { status: "unavailable" };
};

export type PasswordResetResult =
  | { status: "ok" }
  /** The link is wrong, used or expired (links last one hour). */
  | { status: "invalid_token" }
  | { status: "invalid_password" }
  | { status: "unavailable" };

/** Sets a new password with the token from the reset link. */
export const resetPassword = async (
  token: string,
  newPassword: string,
  origin: string,
): Promise<PasswordResetResult> => {
  const base = authBaseUrl();
  if (!base) {
    return { status: "unavailable" };
  }

  try {
    const response = await fetch(`${base}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ token, newPassword }),
      cache: "no-store",
    });
    if (response.ok) {
      return { status: "ok" };
    }
    const body = (await response.json().catch(() => null)) as {
      code?: string;
    } | null;
    if (
      body?.code === "PASSWORD_TOO_SHORT" ||
      body?.code === "PASSWORD_TOO_LONG"
    ) {
      return { status: "invalid_password" };
    }
    return response.status === 400 || response.status === 401
      ? { status: "invalid_token" }
      : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
};

/** Ends the session at Neon Auth. Best effort: the cookie is deleted either way. */
export const signOutSession = async (
  cookie: string,
  origin: string,
): Promise<void> => {
  const base = authBaseUrl();
  if (!base) {
    return;
  }
  try {
    await fetch(`${base}/sign-out`, {
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: origin,
        "Content-Type": "application/json",
      },
      body: "{}",
      cache: "no-store",
    });
  } catch {
    // the local cookie is removed anyway
  }
};

export type EmailCodeResult =
  | { status: "ok" }
  /** Wrong, used or expired code (codes last 15 minutes). */
  | { status: "invalid" }
  | { status: "unavailable" };

/** Confirms the e-mail address with the code Neon Auth sent. */
export const verifyEmailCode = async (
  email: string,
  otp: string,
  origin: string,
): Promise<EmailCodeResult> => {
  const base = authBaseUrl();
  if (!base) {
    return { status: "unavailable" };
  }

  try {
    const response = await fetch(`${base}/email-otp/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, otp }),
      cache: "no-store",
    });
    if (response.ok) {
      return { status: "ok" };
    }
    return response.status === 400 ||
      response.status === 401 ||
      response.status === 403
      ? { status: "invalid" }
      : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
};

/** Sends a new verification code. The answer is the same for unknown e-mails. */
export const sendVerificationCode = async (
  email: string,
  origin: string,
): Promise<{ status: "sent" | "unavailable" }> => {
  const base = authBaseUrl();
  if (!base) {
    return { status: "unavailable" };
  }

  try {
    const response = await fetch(`${base}/email-otp/send-verification-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, type: "email-verification" }),
      cache: "no-store",
    });
    return { status: response.ok ? "sent" : "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
};
