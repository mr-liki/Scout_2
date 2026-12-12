# Government Job Tracker

Cloudflare Pages deployment files. Connect this directory as a new repository.

Pages settings:
- Framework preset: None
- Build command: leave blank
- Build output directory: public
- Root directory: repository root

The site fetches portals only when Start checking is pressed. Portals are stored in this browser; up to 50 can be checked. The API is `functions/api/check.js`.

## Move portals from localhost to Cloudflare

Open the localhost site in the same browser where you entered the portals. Click **Export list** to download `government-job-portals.json`. Open the Cloudflare site and click **Import list**, then select that file. The imported list is saved in that browser. Export a new backup whenever you change the list.
