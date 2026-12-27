// The password rules (AR-0028, 0109), shared so the web app checks a password as it's typed with
// exactly the rules the API enforces. 12 to 128 characters and no composition rules; refused if
// common, one repeated character, or built from the email's name or the display name. The list of
// common passwords stays in the API (it's large), so callers pass `isCommon`.

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

/** What the password might be built from, to refuse passwords that contain it. */
export interface PasswordContext {
  readonly email?: string | undefined;
  readonly displayName?: string | null | undefined;
}

/**
 * Why a password is refused, as a message for the player, or undefined if it's acceptable.
 * `isCommon` gets the password normalized (NFKC) and lowercased.
 */
export function passwordProblem(
  password: string,
  context: PasswordContext = {},
  isCommon: (lower: string) => boolean = () => false,
): string | undefined {
  const normalized = password.normalize('NFKC');
  const length = [...normalized].length;
  if (length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  const lower = normalized.toLowerCase();
  if (isCommon(lower)) return 'That password is too common. Choose another.';
  if (new Set(lower).size === 1) return "Don't use one character repeated.";
  const emailName = context.email?.split('@')[0]?.toLowerCase() ?? '';
  if (emailName.length >= 4 && lower.includes(emailName)) {
    return "Don't build the password from your email address.";
  }
  const name = context.displayName?.trim().toLowerCase() ?? '';
  if (name.length >= 4 && lower.includes(name)) {
    return "Don't build the password from your display name.";
  }
  return undefined;
}
