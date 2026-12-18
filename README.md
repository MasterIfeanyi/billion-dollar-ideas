# Projects Tracker

The public website is in `public/`. Its API runs as a Netlify Function, and project records are stored in a site-wide Netlify Blobs store.

## Configure Netlify

1. Push this folder to a Git repository and import that repository as a site in Netlify. The included `netlify.toml` sets `public` as the publish directory and `netlify/functions` as the functions directory.
2. In Netlify, open **Project configuration → Environment variables** and add:
   - `ADMIN_PASSWORD`: your private admin password.
   - `SESSION_SECRET`: a separate long random secret used to sign the admin login cookie.
3. Trigger a new deploy after setting the variables. Netlify Functions can access the site-wide Blobs store automatically after deployment.
4. Open the deployed site at `/`; sign in at `/admin`.

For local development, install dependencies with `npm install`, link the folder to the Netlify site with `npx netlify link`, set `ADMIN_PASSWORD` and `SESSION_SECRET` in the terminal, then run `npm start`. `netlify dev` serves the static site and functions together.

The projects already in `projects.json` are included as the initial project list until the first admin save. After that, Netlify Blobs is the source of truth and keeps the saved list available across deploys. Add `ADMIN_PASSWORD` and `SESSION_SECRET` only in Netlify's environment settings or your local terminal; do not put them in browser files or commit them.

## Storage note

Netlify Blobs is a key-value store suited to this small project list. The function saves the full list as one JSON value under the `projects` key. If two admin saves happen at almost the same time, the later write replaces the earlier one.
