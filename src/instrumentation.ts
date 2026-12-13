import { validateAuthSecret } from "./lib/auth-env";

export function register(): void {
  validateAuthSecret(process.env.AUTH_SECRET);
}
