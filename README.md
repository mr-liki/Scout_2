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

## Shared portal storage on Cloudflare

The site needs a Workers KV namespace and an encrypted admin key. In Cloudflare, create a KV namespace named `scout-portals`. Open Workers & Pages → `scout-2` → Settings → Bindings → Add → KV namespace. Set the variable name to `PORTALS` and select `scout-portals`. Then go to Settings → Variables and Secrets → Add. Set the name to `ADMIN_KEY`, enter a long random value, select **Encrypt**, and save. Redeploy the latest `main` commit after adding both settings.

The portal list is then read from KV by every browser. Adding, removing, or importing portals prompts for the admin key; the key is kept only for the browser tab session. Checking jobs does not require the key and still happens only when Start is clicked.

To move your localhost list: open localhost in the browser where you entered the portals, click Export list, then on the deployed site click Import list and enter the admin key.
