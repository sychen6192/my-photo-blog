# Security

Please report a vulnerability privately, not in a public issue: open the repository's **Security** tab and choose **Report a vulnerability**.

Include what you did, what happened and which version you used. Only the latest version on `main` gets fixes.

## Good to know

- The site is static. It has no server, accounts, forms or tracking.
- The importer Worker answers only people who can edit the Sanity project. `src/lib/ticket.ts` explains how it knows. It reads photos and adds new ones, but cannot replace or delete a file.
- The bucket's own domain is public. Anyone who knows a file's name can open the original, published or not.
- Project IDs and bucket domains in `gallery.config.ts` are not secrets. API tokens and Deploy Hook addresses are. Keep them out of the repository.
