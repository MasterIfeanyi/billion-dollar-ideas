# Projects Tracker

A small Node.js website for sharing a public list of projects and managing it from a password-protected admin page. Project records live in `projects.json`.

## Run it

1. Install Node.js if it is not already installed.
2. Open a terminal in this folder.
3. Set an admin password for the current terminal session:

   ```powershell
   $env:ADMIN_PASSWORD = "choose-a-long-private-password"
   ```

4. Start the website:

   ```powershell
   npm start
   ```

5. Visit [http://localhost:3000](http://localhost:3000). The public project list is at `/` and the admin page is at `/admin.html`.

The server keeps project changes in `projects.json`. The admin password is supplied through the environment and is never placed in browser code. The login cookie and project editor protect writes on the server. For an internet-facing deployment, run behind HTTPS and use a production hosting setup with appropriate account and session management; this small server is intended for local use or a trusted private environment.
