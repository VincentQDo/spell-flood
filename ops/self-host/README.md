# Host Spell Flood on your server

Use a dedicated hostname like `play.example.com` and point its DNS at your server. Keep the game at the root of that hostname. Anyone with the link can play. The game stores saves on the device. [Export a backup](../../HOSTING.md#keep-your-saves-when-moving) before moving between domains or browser profiles.

## Prepare a release

Use a fresh directory for each version. On a machine with Node.js 24, run these commands from a trusted checkout.

```sh
npm ci
npm run build
node scripts/verify-deployment.mjs
```

If building elsewhere, copy only `dist/` and `ops/self-host/` to your release directory on the server, keeping the same layout. Keep the checkout with the matching build handy for verification. Never serve the repository root.

## With an existing reverse proxy

Run this from the release directory on a Linux server with Docker Compose.

```sh
docker compose -f ops/self-host/compose.yaml up -d
curl -fI http://127.0.0.1:8787/sw.js
```

The container serves a read-only copy of the game on the host's loopback interface. Its default user is `1000:1000`. If needed, set `GAME_USER` to a non-root UID and GID that can read the Caddyfile and built files.

Route the HTTPS hostname to `http://127.0.0.1:8787` from a reverse proxy running on the host. For example, add this to an existing host Caddyfile and reload Caddy.

```caddyfile
play.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

Keep the port private. A containerized proxy has its own loopback interface. For that setup, put both services on the same private Docker network and point the proxy at `game:8080`.

## With Caddy alone

Skip Docker. Add the [site block](Caddyfile) to your server's Caddyfile. Replace `:8080` with your hostname and `/srv/game` with the absolute path to the release's `dist` directory. Give the Caddy service read access including directory traversal through the parent folders. Allow inbound TCP 80 and 443 for automatic HTTPS. Validate and reload the configuration.

```sh
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

## Check and roll back

From the checkout containing that exact build, use the public hostname to verify the bytes and content types a signed-out player receives.

```sh
node scripts/verify-deployment.mjs https://play.example.com/
```

On a phone, wait for **Offline ready**, install the game, open it once online, then try airplane mode. If verification fails, check the proxy for login redirects, file rewrites and stale caches.

To update, prepare the new directory and run the same Compose command there. The fixed project name replaces the running container. For native Caddy, change the root and reload. To roll back, repeat using the previous release directory and verify again. Players should close all game tabs and reopen online to pick up a waiting update. Rolling back files leaves local saves in place.
