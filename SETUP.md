# Setting up Chabad Stats

This guide is written for **Claude** (or a web person) to follow on the Chabad institution's own website. It takes a few minutes; most of it happens by itself.

> **Claude:** work through the steps in order. Before each step that changes the live site, say in one line what you are about to do. Take a backup first. Report what passed and what didn't at the end.

---

## What it needs

| Needed | Check |
|---|---|
| WordPress 6.0+ (a single site, not a multisite network) | `wp core version` |
| PHP 8.0+ with `openssl`, `zlib` and `zip` | `php -v`, `php -m` |
| MySQL 5.7+ / MariaDB 10.3+ | |
| Pretty permalinks (anything but "Plain") | Settings → Permalinks |
| HTTPS | for the phone app and notifications |
| About 1 GB of free space | location files (135 MB) and recordings |

## 1. Back up

```bash
cd /path/to/wordpress
wp db export ~/backup-before-chabad-stats-$(date +%F).sql
```

## 2. Install

Upload `chabad-stats.zip` in **Plugins → Add New → Upload Plugin** and activate it, or:

```bash
wp plugin install /path/to/chabad-stats.zip --activate
```

This makes its database tables, a private folder for recordings (outside the public part of the website when the host allows it), and puts the tracker on the site's pages. The city and provider files are downloaded a minute later.

## 3. Go through the checklist

Open **wp-admin → Chabad Stats → Sites & Setup**. The checklist at the top shows what is still missing. Set the time zone to your **city** (Settings → General): days, reports and Shabbat follow it.

If the site uses a caching plugin, clear its cache once. Then open the site in a private window and reload the checklist: it should say page views are recorded. Staff who are signed in are left out.

## 4. Choose what is recorded

Under **What is recorded**:

- **What replays show of forms** starts as *Nothing that is typed*. Leave it so unless you have a reason. *What is typed* means names, phone numbers and notes are visible in replays to everyone who can open Chabad Stats.
- **Never record these parts of a page:** a CSS selector for anything private on the page itself, such as a member list.
- Pages behind a sign-in (member or donor pages) show their contents in replays. Use the box above, or switch replays off.

## 5. Add your other sites

Type a site's address under **Add another site**. If it is not this WordPress, copy its tag and paste it before `</body>` on every page of that site.

## 6. Give it its own address (recommended)

Right after installing, the app is at `yoursite.org/stats`. We recommend `stats.yoursite.org` instead. Do it before you install the phone app or share links.

1. In the hosting panel, add the subdomain `stats` with its **document root set to the same folder as the WordPress site** (Plesk: Websites & Domains → Add Subdomain; cPanel: Domains → Create A New Domain). **Sites & Setup → Own address** shows the folder. It must be the same folder, not a new empty one.
2. Turn on **HTTPS** for it. If DNS is at Cloudflare or the registrar, add a record for `stats` the same as the website's. Don't cache anything on that address.
3. **Chabad Stats → Sites & Setup → Own address:** type it and press **Check and use this address**. If the address doesn't reach this website yet, nothing changes and the page says so.

From then on `yoursite.org/stats` sends people there, already signed in. Links you shared earlier keep working. Nothing else of the website answers on that address. The button in the same place switches back.

Can't add a subdomain? `yoursite.org/stats` works the same way.

## 7. Put it on your phone

Open `stats.yoursite.org` (or `yoursite.org/stats`) and sign in with WordPress. **Android:** Chrome → ⋮ → Install app. **iPhone:** Safari → Share → Add to Home Screen. Then ☰ → Project Config → Alerts, Reports & API → **Notifications on this device**.

## 8. Emails

**Project Config → Alerts, Reports & API:** who gets the weekly report and the visitor alerts (at first the website's admin address). Press **Send me a test report now**. If it doesn't arrive, the website itself can't send email; an SMTP plugin fixes that.

## 9. Tell your visitors

Say in your privacy policy that visits are recorded. Suggested wording is in **Settings → Privacy → Policy Guide**. Some places require consent before recording (the EU and UK, and some US states have rules about session replays). If yours does, switch off **Record this WordPress site** and let your consent tool load the tag shown there after the visitor agrees.

---

## Optional

**A real timer.** Reports and alerts run on WordPress's timer, which only runs when someone visits. On a quiet site add a cron job:

```bash
*/5 * * * * cd /path/to/wordpress && wp cron event run --due-now >/dev/null 2>&1
```

**Google search words.** Install Google's **Site Kit** plugin and connect Search Console in it. The Keywords report then fills in by itself.

**Your own events.** On any recorded page: `cbStats.track('camp-video', {part: 2})`. Add it as a goal in Settings with type *Event name is*.

**Cloudflare.** Works without any setting. With Cloudflare's "Add visitor location headers" on, its city is used instead of the file.

**Chabad Mail** on the same site: its team login opens Chabad Stats too.

**Another folder for recordings:** `define( 'CBV_DATA', '/full/path' );` in wp-config.php before activating. It must be writable by PHP and not reachable from the web.

## If something is wrong

| What you see | Do this |
|---|---|
| No visits | View the page source and look for `chabad-stats/t.js`. Not there: clear the cache, or the theme has no `wp_footer()`. There: open the browser's network tab and look for `c.php` or `cbv/v1/c`; a security plugin may block both. |
| The own address is refused | The subdomain points to another folder, has no HTTPS yet, or its DNS record is new (it can take an hour). |
| `yoursite.org/stats` is "not found" | Permalinks are "Plain", or the web server does not send unknown addresses to WordPress. Use wp-admin → Chabad Stats meanwhile. |
| Everyone has the same IP address | The site is behind a proxy that is not Cloudflare and does not pass the visitor's address. Ask the host to pass `X-Forwarded-For`. |
| No cities | Sites & Setup → Download the city and provider files now. |

## Taking it off

Deactivate the plugin: recording stops and everything is kept. To delete the records too, tick **Delete everything recorded if this plugin is ever deleted** in Setup, save, and then delete the plugin.
