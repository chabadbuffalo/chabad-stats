# Chabad Stats

See who visits your Chabad institution's websites, how they found you and what they did. It's a WordPress plugin that runs on your own server.

**[Download](https://github.com/chabadbuffalo/chabad-stats/releases/latest)** · **[See more pictures](https://www.chabadbuffalo.com/apps/stats/)** · **[Setup guide](SETUP.md)**

![Summary](docs/summary.jpg)

## Who it's for

Chabad institutions with at least one WordPress site. You can add your other sites too, WordPress or not.

## What it does

- **Every visit:** pages, time, city, device and internet provider.
- **Recordings** of visits you can watch and share by link. What people type is hidden unless you change that.
- **Heatmaps** of where people click and how far they scroll.
- **Where visitors came from:** search, social, ads, email, AI chatbots and other websites.
- **All your sites in one list.** A visitor who goes from one to another shows as one visit.
- **Goals:** donations (GiveWP), forms, downloads and clicks to other sites.
- **Short links** for flyers and QR codes that count each click.
- **Weekly email report**, and alerts when a visitor you named comes back.
- **Phone app** with notifications, quiet on Shabbat.

## Claude adapts it to what you use

Donations are counted from GiveWP. On another donation or form tool? Tell Claude: "Adapt Chabad Stats to the donation and form tools we use." Keep a note of your changes, because an update can overwrite them.

## Pictures

| | |
|---|---|
| ![Every visit](docs/activity.jpg) | ![Watching a visit](docs/replay.jpg) |
| Every visit | Watch what a visitor saw and did |

![Heatmap](docs/heatmap.jpg)

*The sites, visitors and numbers in these pictures are made up.*

## What you need

- WordPress 6 or newer (not a multisite network) and PHP 8 or newer
- https, for the phone app and notifications
- About 1 GB of free space

## Install

1. Download `chabad-stats.zip` from the [latest release](https://github.com/chabadbuffalo/chabad-stats/releases/latest).
2. Back up your website.
3. In WordPress, go to **Plugins → Add New → Upload Plugin**, choose the file and activate it.
4. Open **Chabad Stats → Sites & Setup**. It starts recording that site right away.

## Setup

1. Go through the checklist at the top of the page.
2. Choose what is recorded.
3. Add your other sites. Ones that aren't on this WordPress need one line pasted in.
4. **Give it its own address (recommended):** **stats.yoursite.org** instead of yoursite.org/stats. Add the subdomain at your web host, then type it under **Own address** on the same page.
5. Open Chabad Stats at that address and install it on your phone.

Details are in [SETUP.md](SETUP.md).

## Privacy and where data is stored

- Visits are in your own website's database. Recordings are in a private folder on your server and are deleted after 30 days, unless you change that.
- Visits and recordings are not sent to an outside statistics service. City and provider are looked up on your server.
- The app loads its charts, map and replay player from public services when you open it.
- Visitors whose browser asks not to be tracked are left out, unless you change that.
- **Tell your visitors.** Say in your privacy policy that visits are recorded. The plugin suggests wording. Some places require consent first.

## Updating

It doesn't update itself. Back up, then upload the new version the same way and choose **Replace current with uploaded**.

## Help

Email [apps@chabadbuffalo.com](mailto:apps@chabadbuffalo.com). Please don't send passwords or visitors' details.

## License

GPL v2 or later. See [LICENSE](LICENSE). You may use it, change it and pass it on; versions you pass on must stay open too.

Uses rrweb (MIT), the MaxMind reader (Apache 2.0) and Open Sans (OFL); their notices are in `chabad-stats/lib/`. Location data by [DB-IP](https://db-ip.com) and [GeoNames](https://www.geonames.org) (CC BY 4.0).

Made by [ChabadBuffalo.com](https://www.chabadbuffalo.com/).
