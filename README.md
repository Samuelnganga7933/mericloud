# MeriCloud website

Marketing site for MeriCloud, a software and systems engineering company.

## Structure

| Path | Purpose |
|---|---|
| `index.html` | Site entry point and page shell. |
| `404.html` | Not-found page. |
| `error.html` | Legacy error URL that redirects to `404.html`. |
| `privacy.html` | Privacy policy. |
| `terms.html` | Terms and conditions for website use. |
| `sitemap.xml` | Search engine sitemap. |
| `robots.txt` | Crawler rules and sitemap location. |
| `assets/css/site.css` | Site styles, including light and dark themes. |
| `assets/js/site.js` | Page content, navigation and form handling. |
| `api/notify.js` | Vercel function: forwards website forms to Formspree and Telegram. |
| `api/inbound.js` | Vercel function: receives Resend inbound email and alerts Telegram. |
| `lib/telegram.js` | Shared Telegram message sender. |
| `assets/images/` | Photography used throughout the site. |
| `assets/favicons/` | Favicons and the Apple touch icon. |
| `favicon.ico`, `favicon.svg` | Root copies browsers request by convention. |

The site is plain static HTML, CSS and JavaScript, with two Vercel Functions in `api/`. There is no build step.

## Deployment

The site is hosted on Vercel from this repository root. Pushing to `main` deploys the files above and the functions in `api/`. `index.html`, `404.html`, `privacy.html`, `terms.html`, `sitemap.xml`, `robots.txt` and `assets/` must stay at the root.

## Forms

The contact and newsletter forms post to `/api/notify` with AJAX; no email app is opened. That function forwards the submission to Formspree and, when configured, sends a Telegram alert. The Formspree endpoint defaults to `https://formspree.io/f/mkjrgpya` and can be changed with the `FORMSPREE_ENDPOINT` environment variable.

Contact submissions include the fields `name`, `email`, `phone`, `organisation`, `topic`, `message`, `budget`, `timeline` and `contact_preference`. Newsletter submissions include `email` and the hidden `form=newsletter` field. Both include a `_subject` value and a hidden `_gotcha` honeypot field.

## Telegram alerts

Two Vercel functions post to Telegram:

- `/api/notify` sends contact and newsletter form submissions.
- `/api/inbound` sends every email Resend delivers to the `email.received` webhook.

Create a bot with Telegram's `@BotFather`, send it a message, then read your chat ID from `https://api.telegram.org/bot<token>/getUpdates`. Set these variables in Vercel under Project Settings, Environment Variables:

| Variable | Purpose |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Bot token from `@BotFather`. |
| `TELEGRAM_CHAT_ID` | Your user, group or channel chat ID. |
| `RESEND_API_KEY` | Lets `/api/inbound` fetch the received email body. |
| `RESEND_WEBHOOK_SECRET` | Verifies Resend webhook signatures. Required for inbound email. |
| `FORMSPREE_ENDPOINT` | Optional. Overrides the default Formspree project. |
| `ALLOWED_ORIGINS` | Optional. Comma-separated origins allowed to post forms. |

In Resend, add a webhook for the `email.received` event pointing to `https://mericloud.tech/api/inbound`, then copy its signing secret into `RESEND_WEBHOOK_SECRET`. Redeploy after changing environment variables.

If the Telegram variables are missing, alerts are skipped and forms still work. Inbound email returns an error until `RESEND_WEBHOOK_SECRET` is set. Never commit `.env` files; they are ignored by git.

The company email address is `hello@mericloud.tech`. Keep it consistent anywhere it appears. It is only used for direct contact links; form submissions do not use `mailto:`.

## Notes

- Colours follow the visitor browser setting (light or dark). There is no theme toggle.
- The cookie banner stores the visitor choice in local storage. It does not set analytics cookies yet.
- The legal pages use plain-language wording and deliberately avoid naming specific jurisdictions, statutes or fixed liability amounts. Review both documents before launch.
- The footer links to `privacy.html` and `terms.html`. Update `sitemap.xml` and the domain in `robots.txt` if the site moves.
- Legal technology and the two prototype products use a generic office photo. Replace it with real screenshots when available.
- Service lists, process stages and FAQ answers are drafted wording. Check them against what the company actually offers before launch.
