const MIN_AUTH_SECRET_LENGTH = 32;

const PLACEHOLDER_PATTERNS = [
  /^change-this-/i,
  /^dev-only-/i,
  /change-in-production/i,
  /secure-random-secret/i,
];

export function validateAuthSecret(secret: string | undefined): string {
  const value = secret?.trim();

  if (
    !value ||
    value.length < MIN_AUTH_SECRET_LENGTH ||
    PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(value))
  ) {
    throw new Error(
      "AUTH_SECRET must be set to a random value of at least 32 characters."
    );
  }

  return value;
}

export function getAuthSecret(): string {
  return validateAuthSecret(process.env.AUTH_SECRET);
}
