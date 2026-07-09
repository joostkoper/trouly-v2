# Security Rotation Runbook

Use this runbook when a secret may have been exposed in local tooling, logs, screenshots, or chat context.

## Rotate Immediately

- Supabase production service-role key.
- Stripe production secret key.
- Stripe webhook signing secret.
- Any production database URLs that include a password.
- Resend/API provider keys if they were present in the same exposed env file.

## After Rotation

1. Update secrets only in the provider dashboard or deployment environment manager.
2. Keep local `.env.*` files untracked. Use `.env.example` for names only.
3. Run `npm run security:secrets` before commit.
4. Redeploy production after replacing provider-side secrets.
5. Revoke the old keys after confirming the new deployment is healthy.

## Notes

- `CRON_SECRET` is required for scheduled mutation endpoints. Vercel Cron sends it as `Authorization: Bearer <secret>` when the env var is configured.
- Never paste production secrets into issue trackers, commit messages, docs, or review prompts.
