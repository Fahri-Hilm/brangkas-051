# Security rotation checklist

The repository previously contained a fallback session secret and default admin
seed passwords. Removing them from the current code does not remove them from
Git history, so production credentials must be rotated.

## Required production actions

1. Set `AUTH_SECRET` in Heroku config vars to a unique random value of at
   least 32 characters. Changing it invalidates every existing session.
2. Set `ROTATE_OWNER_PASSWORD` and `ROTATE_BENDAHARA_PASSWORD` to unique
   12-128 character passwords in a one-off Heroku environment.
3. Deploy this code so the `tokenVersion` column exists.
4. Run the rotation once:

   ```bash
   npm run db:rotate-admin-passwords
   ```

5. Remove the `ROTATE_*` config vars after successful rotation.
6. Verify that the old admin passwords fail and the new passwords succeed.
7. Consider making the GitHub repository private until its history has been
   reviewed and, if necessary, rewritten.

## Seed behavior

Seed no longer runs during Heroku release. Run it manually only when needed.
If `owner051` or `bendahara051` does not exist, seed requires the matching
`SEED_*_PASSWORD` environment variable. Seed never changes the password of an
existing account.
