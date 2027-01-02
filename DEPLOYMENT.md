# Deploying Rainwave

How the code on `main` runs on the production server, and how to update it. This repository is
public: never put passwords in this file.

## How it is set up

| What | Where |
| --- | --- |
| Code | `/opt/rainwave6`, a git checkout of `main`. Owned by root, so the app can't change its own code |
| Settings and passwords | `/opt/rainwave6/src/common/config_local.py`. Overrides `config.py`. Git ignores it |
| Python and packages | `/opt/rainwave6/.venv`, with Python itself in `/opt/uv-python` |
| `uv` | `/usr/local/bin/uv`. Only used to install packages, not to run Rainwave |
| Website | `/opt/rainwave6/frontend_r5/static`. nginx serves it directly |
| Admin panel | `/opt/rainwave6/admin/dist`, at `/admin/`. nginx serves it directly |
| Album art | `/var/www/rainwave.cc/album_art`, written by the scanner |
| Music | `/icecast`, which Rainwave only reads |
| Logs | `/var/log/rainwave`, plus `journalctl -u <service>` |
| nginx | `/etc/nginx/sites-available/rainwave.cc` |

| Service | What it does |
| --- | --- |
| `rainwave-zmq-proxy` | Passes messages between the other services. Starts first |
| `rainwave-backend` | Picks the songs. The streamers ask it what to play |
| `rainwave-api` | Answers the website and apps. Won't start until the backend has filled the schedule, and retries every 5 seconds |
| `rainwave-scanner` | Watches `/icecast` for new and changed music |
| `rainwave-streamer@1` to `@6` | Play the music. A separate project, in `/home/rainwave/streamer` |
| `rainwave-offline-*` | The fallback streams. Independent: leave them running |

Everything runs as the `rainwave` user.

## Updating

### 1. On your computer

Run the tests, commit, and push to `main`. The server can only install what is on GitHub.

### 2. On the server, as root

```
sudo -i
cd /opt/rainwave6

# Write this down: it is the version to go back to
git rev-parse --short HEAD

git pull --ff-only
UV_PYTHON_INSTALL_DIR=/opt/uv-python uv sync --frozen --no-dev
```

Nothing has changed for listeners yet, except for files in `frontend_r5`, which are live at once.

### 3. Restart what changed

| What you changed | What to restart |
| --- | --- |
| `frontend_r5` | Nothing |
| `admin` | Nothing, but build and upload it (see below) |
| `src/api` or `lang` | `systemctl restart rainwave-api` |
| `src/scanner` | `systemctl restart rainwave-scanner` |
| `src/tools` | Nothing. Cron uses the new code on its next run |
| `src/backend`, `src/common`, packages, or you aren't sure | All three, as below |

```
systemctl restart rainwave-backend
systemctl restart rainwave-api rainwave-scanner
```

Restarting the backend also restarts the streamers, so listeners hear a short interruption.

If a file in `systemd/` changed, do this before restarting:

```
cp /opt/rainwave6/systemd/*.service /etc/systemd/system/
systemctl daemon-reload
```

### 4. Check that it works

```
systemctl --failed
systemctl is-active rainwave-{zmq-proxy,backend,api,scanner} rainwave-streamer@{1..6}
for s in 1 2 3 4 5 6; do curl -s -o /dev/null -w "station $s: %{http_code}\n" "https://rainwave.cc/api4/info?sid=$s"; done
```

Expect no failed services, `active` ten times, and `200` six times. Then open the site, log in, and
vote or rate a song.

## Going back to the previous version

```
cd /opt/rainwave6
git checkout <the version you wrote down>
UV_PYTHON_INSTALL_DIR=/opt/uv-python uv sync --frozen --no-dev
systemctl restart rainwave-backend
systemctl restart rainwave-api rainwave-scanner
```

Run `git checkout main` before the next update. This doesn't undo changes to the database.

## Admin panel

The server has no Node, so build the panel on your computer and upload the result:

```
cd admin
npm ci
npm run build
rsync -rt --delete -e "ssh -p 2234" dist/ rainwave.cc:admin_upload/
```

Then, as root on the server. Use your own user name in the path:

```
rsync -rt --delete --chmod=D755,F644 /home/<you>/admin_upload/ /opt/rainwave6/admin/dist/
```

## Changing a setting

Edit `/opt/rainwave6/src/common/config_local.py` as root, then restart the backend, API and scanner.
Only add what differs from `config.py`. The file must stay readable by `rainwave` only:

```
chown rainwave:root /opt/rainwave6/src/common/config_local.py
chmod 400 /opt/rainwave6/src/common/config_local.py
```

Never run `git clean -x` in `/opt/rainwave6`: it deletes this file.

## Running a tool by hand

Always as `rainwave`, never as root:

```
cd /opt/rainwave6
sudo -u rainwave .venv/bin/python src/tools/recalculate_albums.py
sudo -u rainwave .venv/bin/python src/rw_scanner.py --full
```

## Cron jobs

These are in `/etc/crontab`:

```
0    6 * * *  rainwave  umask 002; cd /opt/rainwave6 && .venv/bin/python src/tools/auto_copy.py >> /var/log/rainwave/auto_copy_stdout 2>&1
10   7 * * *  rainwave  cd /opt/rainwave6 && .venv/bin/python src/tools/auto_ph.py >> /var/log/rainwave/cron_errors.log 2>&1
10   7 * * *  rainwave  cd /opt/rainwave6 && .venv/bin/python src/tools/auto_pvp.py >> /var/log/rainwave/cron_errors.log 2>&1
*/10 * * * *  rainwave  cd /opt/rainwave6 && .venv/bin/python src/tools/icecast_sync.py >> /var/log/rainwave/cron_errors.log 2>&1
```

## Stopping and starting everything

```
systemctl stop rainwave-scanner rainwave-api rainwave-backend rainwave-zmq-proxy

systemctl start rainwave-zmq-proxy rainwave-backend
systemctl start rainwave-api rainwave-scanner rainwave-streamer@{1..6}
```

Stopping the backend also stops the streamers, and starting it does **not** bring them back. That is
why they are in the last line. Listeners hear the offline streams in the meantime.

## When something is wrong

- **See why a service stopped:** `journalctl -u rainwave-api -n 50`, and the files in `/var/log/rainwave`.
- **The API keeps restarting:** it is usually waiting for the backend. Look at the backend first.
- **The site answers `server_just_started`:** memcached was emptied. The next song change fixes it, or
  restart the backend.
- **The music is the offline stream:** start the streamers, `systemctl start rainwave-streamer@{1..6}`.
- **Album art is missing:** run `src/rw_scanner.py --art` as shown under "Running a tool by hand".

## Installing on a new server

Needs PostgreSQL, memcached, nginx, git and `rsgain`, a `rainwave` user, and `uv` in `/usr/local/bin`.

```
git clone https://github.com/rmcauley/rainwave.git /opt/rainwave6
cd /opt/rainwave6
UV_PYTHON_INSTALL_DIR=/opt/uv-python uv sync --frozen --no-dev
```

Then create `config_local.py`, upload the admin panel, copy the service files, add the cron jobs, and
set up nginx. `frontend_r5/README.md` lists which addresses nginx must pass to the API. Start everything
in the order shown above, and run `systemctl enable` for each service so that it starts after a reboot.
