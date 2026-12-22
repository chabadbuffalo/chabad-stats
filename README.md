# Chabad Stats

See who is visiting your Chabad house's websites, as it happens. A WordPress plugin that runs on **your own server**: no monthly fee, no outside statistics service.

- **Every visit:** the pages they read, how long they stayed, their city, device and internet provider, and how they found you.
- **Session replays:** watch what a visitor saw and did. What people type into forms is hidden unless you choose otherwise. Share a replay by link.
- **Heatmaps:** where people click and how far they scroll.
- **All your sites in one list**, also ones that are not WordPress, and one journey when a visitor goes from one to another.
- **Traffic sources:** search, social, ads, email, AI chatbots, other websites. Google search words through Google's Site Kit plugin.
- **Goals, links and pixels:** donations (GiveWP), forms, downloads; a short link per flyer or QR code; an invisible image for emails.
- **Weekly emails**, visitor alerts, and phone notifications. Nothing is sent on Shabbat.
- **Phone app** you can install.

## Install

Read **[SETUP.md](SETUP.md)**. If you use Claude, tell it: *"Install Chabad Stats on my site using SETUP.md."*

Or by hand: WordPress → Plugins → Add New → Upload Plugin → `chabad-stats.zip` → Activate → **Chabad Stats → Sites & Setup**.

## What's in this package

| Path | What it is |
|---|---|
| `chabad-stats/` | The plugin. `chabad-stats.php` lists what each file does. |
| `SETUP.md` | Step-by-step setup, written for Claude or a web person. |

Uses [rrweb](https://github.com/rrweb-io/rrweb) for recordings (MIT), a reader for location files by MaxMind (Apache 2.0), Open Sans (OFL), location data from [DB-IP](https://db-ip.com) (CC BY 4.0) and [GeoNames](https://www.geonames.org) (CC BY 4.0). Charts, map and replay player load from public code libraries (cdnjs, unpkg) in the app only, never on your website's pages.

Made by [ChabadBuffalo.com](https://www.chabadbuffalo.com/apps/stats/).
