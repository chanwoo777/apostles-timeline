# Security policy

## What this site is

A static website served by GitHub Pages over HTTPS. There is no server code, no login, no forms, no cookies, no analytics and no tracking. The only things it stores are your language choice (한국어 or English) and the milestones, seals and guesses you have walked, kept in your own browser's local storage.

## Protections in place

- **Content-Security-Policy** (set in `index.html`): scripts may only load from this site, with no inline scripts and no `eval`. Styles load only from this site and Google Fonts, fonts only from Google Fonts. No network requests, form submissions, plugins or `<base>` changes are allowed.
- **Inline styles are allowed** (`style-src 'unsafe-inline'`), because the map, the roads and the timelines position each milestone with inline styles. Scripts stay strict, and no page content comes from the URL or from user input, so this does not open a path for injected code.
- **No third-party scripts.** All code is in `app.js` in this repository.
- **Safe text handling.** Text placed into the page is escaped, and all the data is fixed in the source rather than taken from the URL or user input. The address only chooses which apostle, milestone and language to show: the apostle must be one of the fourteen, the milestone must be a number, and anything else is ignored.
- **Search summaries** (`application/ld+json` in the apostle pages) are data, not scripts. Browsers do not run them, so the script policy stays strict.
- **Sharing** uses the browser's own share sheet or copies the link to the clipboard when you press the button. Nothing is sent anywhere by the site.
- **External links** open in a new tab with `rel="noopener noreferrer"`, and the referrer policy is `strict-origin-when-cross-origin`.
- **HTTPS only** through GitHub Pages' enforced HTTPS.

GitHub Pages cannot send custom HTTP headers, so protections that only work as headers (such as `frame-ancestors`) are not available. The site has no accounts or actions to hijack, so the risk from being framed is low.

## Reporting a problem

Please report security issues privately through this repository's **Security** tab → **Report a vulnerability**, rather than opening a public issue.
