# Contact form Worker

A small Cloudflare Worker that receives the website's contact form and emails it to you.
Your email address stays secret: it's stored in Cloudflare, never in the site or this repo.

```
Visitor ──form──▶ Worker (Cloudflare) ──email──▶ your inbox
                   checks origin, honeypot, fields
```

Free: Workers' free plan covers far more than a personal site needs.

## Choose how the email is sent

> **groguelon.fr uses Resend (Option B):** its DNS is managed by DNSimple, and Email Routing
> requires Cloudflare DNS. `wrangler.toml` is already set up for Resend.

| | **Cloudflare Email Routing** (default) | **Resend** |
|---|---|---|
| Requirement | Your domain uses Cloudflare DNS | Any domain (DNS records added at your registrar) |
| Third party | None | Resend |
| Cost | Free | Free tier |

Pick Email Routing if your domain is (or will be) on Cloudflare; otherwise use Resend.
The Worker code currently sends with Resend only; Email Routing support was removed since this domain can't use it.

> Cloudflare changes its dashboard regularly. If a menu below has moved, the
> official docs are the reference: developers.cloudflare.com/email-routing and
> developers.cloudflare.com/workers.

---

## 1. Prerequisites

- A Cloudflare account (free).
- Node.js 18+.
- A domain. For Email Routing it must use Cloudflare's nameservers
  (Cloudflare dashboard → **Add a site**, then change the nameservers at your registrar).

## 2. Set up email delivery

### Option A: Cloudflare Email Routing

1. Cloudflare dashboard → your domain → **Email** → **Email Routing** → **Get started / Enable**.
   Accept the DNS records it adds (MX, SPF).
2. **Destination addresses** → add your personal inbox (e.g. your Gmail) and click the
   verification link Cloudflare emails you. Only verified addresses can receive mail from Workers.
3. Pick a sender address on your domain, e.g. `contact@yourdomain.com`. It doesn't need a mailbox.

### Option B: Resend

1. Create an account at resend.com → **Domains** → add your domain and create the DNS records it shows.
2. **API Keys** → create a key with "Sending access".
3. In `wrangler.toml`, delete the `[[send_email]]` block.

## 3. Configure

Edit `wrangler.toml`:

```toml
ALLOWED_ORIGINS = "https://yourdomain.com,http://localhost:1313"
FROM_ADDRESS = "contact@yourdomain.com"
```

`ALLOWED_ORIGINS` lists the exact sites allowed to use the form (scheme + host, no trailing slash).
Keep `http://localhost:1313` to test from `just serve`.

## 4. Install and log in

```sh
cd cloudflare/contact-worker
npm install
npx wrangler login        # opens the browser to authorize Wrangler
```

## 5. Store your address (and Resend key) as secrets

```sh
npx wrangler secret put TO_ADDRESS        # your verified personal inbox
npx wrangler secret put RESEND_API_KEY    # Option B only
```

Secrets are encrypted in Cloudflare and never appear in the code.

## 6. Deploy

```sh
npx wrangler deploy
```

It prints the Worker URL, e.g. `https://contact-form.<your-subdomain>.workers.dev`.

## 7. Test it with curl

```sh
curl -i https://contact-form.<your-subdomain>.workers.dev \
  -H "Origin: http://localhost:1313" \
  -F name="Test" -F email="test@example.com" -F message="Hello from curl"
```

Expect `HTTP/2 200` and `{"ok":true}`, and the email in your inbox (check spam the first time).
Errors return a JSON `error`. Watch live logs with `npx wrangler tail`.

## 8. Connect the website

In the site's `hugo.toml`:

```toml
[params.contact_form]
  action = 'https://contact-form.<your-subdomain>.workers.dev'
  honeypot = '_gotcha'
```

Run `just serve`, open the Contact page and send a message. You should see the success message
and receive the email. Replying to it goes straight to the visitor (Reply-To is set).

## 9. Optional: a nicer URL

If the domain is on Cloudflare: Worker → **Settings** → **Domains & Routes** → **Add custom domain**,
e.g. `contact.yourdomain.com`, then use that URL as `action`.

## Local development

```sh
cp .dev.vars.example .dev.vars   # then edit it
npx wrangler dev                 # http://localhost:8787
```

Point `action` at `http://localhost:8787` while testing. Locally, Wrangler may simulate
Email Routing instead of really sending; test real delivery against the deployed Worker.

## What the Worker protects against

- **Other websites** posting to it: only `ALLOWED_ORIGINS` are accepted.
- **Bots**: the hidden honeypot field; a filled one is silently discarded.
- **Abuse of size**: name ≤ 120, email ≤ 200, message ≤ 5000 characters.

If spam ever gets through, the next step is Cloudflare Turnstile (a free, privacy-friendly CAPTCHA).
