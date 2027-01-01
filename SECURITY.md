# Security

Please report a vulnerability privately, not in a public issue: open the repository's **Security** tab and choose **Report a vulnerability**.

Include what you did, what happened and which version you used. Only the latest version on `main` gets fixes.

## Good to know

- The site is static. It has no server, accounts, forms or tracking.
- The importer Worker is public. It lists file names and camera data of photos that are already public in the bucket, and can change nothing. Set `ALLOWED_ORIGINS` in `importer/wrangler.jsonc` to limit which sites may call it from a browser.
- Project IDs and bucket domains in `gallery.config.ts` are not secrets. API tokens and Deploy Hook addresses are. Keep them out of the repository.
