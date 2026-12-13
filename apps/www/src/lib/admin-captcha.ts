/**
 * Emergency switch. The captcha keys are edited inside the admin, so a wrong key
 * (or an unreachable API) would lock the admin out. Whoever can change the www
 * environment can turn the captcha off for the admin sign-in only.
 */
export const isAdminCaptchaDisabled = (): boolean =>
  process.env.ADMIN_CAPTCHA_DISABLED?.trim().toLowerCase() === "true";
