import type { CaptchaCheck } from "./captcha";

export const captchaMessages: Record<Exclude<CaptchaCheck, "ok">, string> = {
  failed: "Ověření, že nejste robot, se nepodařilo. Zkuste to prosím znovu.",
  limited: "Příliš mnoho pokusů. Zkuste to prosím za chvíli.",
  unavailable: "Služba není dostupná. Zkuste to prosím později.",
};
