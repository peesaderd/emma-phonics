# Emma Phonics API server (snapshot)

`emma_phonics_api_server.py` is a versioned snapshot of the live server:

    /home/openhands/emma-phonics/api_server.py

The systemd unit `emma-phonics.service` runs that live path directly. Do not
assume editing the snapshot changes the running service: to deploy a change,
edit/patch the live path (or copy this snapshot over it), then
`sudo systemctl restart emma-phonics`.

The snapshot is committed so server-side changes (e.g. `/wallet/get`,
`/wallet/save`, `/curriculum/get`, `/curriculum/save`) can be reviewed and
rolled back with the frontend in the same git history.

`curriculum_content.json` is the versioned syllabus (lesson text, quiz questions)
served at `/kidobits/api/curriculum/content`. Edit it here, copy it to
`/home/openhands/emma-phonics/data/curriculum_content.json` on the live host,
and restart emma-phonics. Pages (e.g. theme_science_world.html) fetch it live
with an embedded copy only as an offline fallback.

Runtime state files (`data/progress.json`, `data/curriculum.json`,
`data/wallet.json`) stay on the live host and are intentionally not tracked.
