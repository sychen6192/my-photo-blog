# Contributing

Bug reports, fixes and translations are welcome. For a larger change, please open an issue first, so nobody works in vain.

## Set up

```sh
npm install
npm run demo
```

The demo uses the sample albums in `content/albums`, so you need no Sanity or Cloudflare account.

## Before you open a pull request

```sh
npm run format
npm run check
npm test
npx playwright install chromium   # once
npm run test:e2e
```

CI runs the same steps.

## What fits the project

One rule decides most design questions: **the photographs are the only colour.** No filters, rounded corners or shadows, no colour in the interface, and nothing on top of a photo. Photos are never cropped, covers included. [DESIGN.md](DESIGN.md) has the details, in Chinese.

- Every page has to work with a keyboard, with a screen reader and without JavaScript.
- Text that visitors read belongs in `src/lib/i18n.ts`, in every language.
- Anything an owner may want to change belongs in the Studio's site settings, not in code. A new setting needs a field in `src/sanity/schemaTypes/siteSettings.ts` and in `SiteSettings` in `src/lib/config.ts`.
- New dependencies need a licence that allows commercial use.

## Add a language

Copy one block in `src/lib/i18n.ts`, translate the values and add it to `languages`. Then add the code to `locale` in `src/content.config.ts` and to the list in `siteSettings.ts`.

By contributing you agree that your work is published under the [MIT licence](LICENSE).
