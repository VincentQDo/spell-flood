# Keep Forgejo Actions running

Use a dedicated Linux x86-64 VM with systemd 252+, Docker Engine, curl and sudo. These instructions assume a fresh VM and a trusted checkout of this branch. Run the commands from `ops/runner`. The VM needs outbound HTTPS and no inbound runner port.

The runner service has root-equivalent Docker access. Keep it separate from the game server, Forgejo and private networks. Review code and workflow changes before approving jobs from forks. Keep production credentials in Forgejo Actions secrets.

## 1. Install Forgejo Runner 12.13.3

```sh
(
  set -eu
  cd "$(mktemp -d)"
  file=forgejo-runner-12.13.3-linux-amd64
  curl -fsSLO "https://code.forgejo.org/forgejo/runner/releases/download/v12.13.3/$file"
  echo "7f3cce915b922e6567272bf706d35c3b9cec6b69ed4d27340ace5cf52abdeefe  $file" | sha256sum -c -
  sudo install -m 0755 "$file" /usr/local/bin/forgejo-runner
)
sudo useradd --system --create-home --home-dir /var/lib/spell-runner --shell /usr/sbin/nologin spell-runner
sudo install -m 0644 config.yml /etc/spell-runner.yml
sudo install -m 0644 spell-runner.service /etc/systemd/system/spell-runner.service
```

## 2. Connect only this repository

In Spell Flood on Forgejo 15, go to **Settings → Actions → Runners → Create new runner**. Name it `spell-flood-ci` and use persistent mode. [Forgejo displays a UUID and a token](https://forgejo.org/docs/v15.0/admin/actions/registration/).

Replace `REPLACE_WITH_RUNNER_UUID` in the installed config with the UUID. Paste just the token at the hidden prompt in the second command. Keep both values out of the checkout.

```sh
sudoedit /etc/spell-runner.yml
sudo sh -c 'umask 077; systemd-ask-password "Forgejo runner token" > /etc/spell-runner.token'
sudo systemctl daemon-reload
sudo systemctl enable --now spell-runner.service
sudo systemctl status spell-runner.service
```

## 3. Check the connection

Look for **Online** and label `spell-flood` on the repository runners page. Open **Actions** and confirm the next check runs. For troubleshooting use `sudo journalctl -u spell-runner -n 40`.

Each job gets a fresh Node 24 container. Keep `docker_host: "-"`, `privileged: false` and `valid_volumes: []` so jobs have no Docker socket or host mounts. To retire the VM, run `sudo systemctl disable --now spell-runner` and delete its runner in Forgejo.
