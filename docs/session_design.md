Sessions, climbs and logbook: design

A session is a dated document of text, photos and video. It covers one or more climbs, each with its own attempts and notes. A project is a climb with a flag set, not a separate entity.

SQL is written for PostgreSQL. Adapt types, naming and the users.id type to the existing codebase.

Rules
Scope every query to the logged-in user. Return 404, not 403, for another user's records.
Check that every referenced ID (climb, session, media) belongs to the user, not just the parent record.
Enforce limits on the server. Client checks are only for fast feedback.
Never overwrite grade_raw with a converted grade.
Schema
sql
CREATE TABLE climbs (
id UUID PRIMARY KEY,
user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
name TEXT NOT NULL,
discipline TEXT NOT NULL CHECK (discipline IN ('boulder', 'route')),
grade_score INTEGER, -- NULL until grade conversion is built
location_name TEXT,
sector TEXT,
indoor BOOLEAN NOT NULL DEFAULT false,
is_project BOOLEAN NOT NULL DEFAULT false,
project_status TEXT CHECK (project_status IN ('active', 'sent', 'shelved')),
beta TEXT, -- not built; replaced by beta maps (see below)
created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON climbs (user_id, is_project);

CREATE TABLE sessions (
id UUID PRIMARY KEY,
user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
date DATE NOT NULL, -- user's local date
title TEXT,
location_name TEXT,
indoor BOOLEAN NOT NULL DEFAULT false,
duration_min INTEGER CHECK (duration_min >= 0),
conditions TEXT,
energy_rating SMALLINT CHECK (energy_rating BETWEEN 1 AND 5),
created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON sessions (user_id, date DESC);

CREATE TABLE session_climbs ( -- one climb worked in one session
id UUID PRIMARY KEY,
session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
climb_id UUID NOT NULL REFERENCES climbs(id) ON DELETE RESTRICT,
position INTEGER NOT NULL,
attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
sent BOOLEAN NOT NULL DEFAULT false,
send_style TEXT, -- flash | onsight | redpoint; NULL unless sent
high_point TEXT, -- replaced by highpoints (see below)
summary TEXT,
UNIQUE (session_id, climb_id),
UNIQUE (id, session_id) -- target for the blocks foreign key
);
CREATE INDEX ON session_climbs (climb_id);

CREATE TABLE media (
id UUID PRIMARY KEY,
user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
kind TEXT NOT NULL CHECK (kind IN ('photo', 'video')),
status TEXT NOT NULL DEFAULT 'pending'
CHECK (status IN ('pending', 'uploaded', 'processing', 'ready', 'failed')),
original_key TEXT NOT NULL,
storage_key TEXT, -- processed file
thumbnail_key TEXT,
mime TEXT NOT NULL,
bytes BIGINT,
duration_s NUMERIC,
width INTEGER,
height INTEGER,
error TEXT,
created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE blocks (
id UUID PRIMARY KEY,
session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
session_climb_id UUID, -- NULL = general session notes
type TEXT NOT NULL CHECK (type IN ('text', 'photo', 'video')),
position INTEGER NOT NULL,
content JSONB NOT NULL DEFAULT '{}', -- text: {text}; media: {caption}
media_id UUID REFERENCES media(id),
created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
FOREIGN KEY (session_climb_id, session_id)
REFERENCES session_climbs (id, session_id) ON DELETE CASCADE,
CHECK ((type = 'text') = (media_id IS NULL))
);
CREATE INDEX ON blocks (session_id);
CREATE INDEX ON blocks (session_climb_id);
CREATE INDEX ON blocks (media_id);

Create each table in the slice that needs it. In slice 3, create blocks without media_id and with type limited to text; add the media parts in slice 5.

Behaviour
Promote to project: set is_project = true and project_status = 'active'. No data moves, and existing history stays attached.
Unflag a project: set is_project = false and project_status = NULL.
Delete a project: delete the climb if it is in no session, otherwise unflag it. Its own photos are deleted only with the climb.
Send a project: when sent is ticked, set project_status = 'sent'. When its only send is unticked or deleted, set it back to 'active'.
Logbook: climbs with at least one session_climbs row where sent = true, whether or not they are projects.
Add a climb to a session: the picker searches unsent climbs before offering a new one. Sent climbs are left out, unless they are a reopened project.
Delete a climb: return 409 if it has session history.
Remove a climb from a session: deletes its notes in that session, so confirm first. The climb itself stays.
API
GET /climbs?project=&q= POST /climbs
GET /climbs/:id PATCH /climbs/:id DELETE /climbs/:id
GET /climbs/:id/timeline GET /logbook

GET /sessions POST /sessions
GET /sessions/:id PATCH /sessions/:id DELETE /sessions/:id
POST /sessions/:id/climbs { climb_id } or { new_climb: {...} }
PATCH /session-climbs/:id DELETE /session-climbs/:id

POST /sessions/:id/blocks text blocks; session_climb_id optional
PATCH /blocks/:id content, position, session_climb_id
DELETE /blocks/:id

POST /sessions/:id/media creates media + block, returns upload URL
POST /media/:id/complete verifies the upload, queues processing
GET /media/:id status and signed view URLs

GET /sessions/:id returns the session, its general blocks, and its climbs in order with their blocks nested. new_climb creates the climb and the session_climbs row in one transaction.

Project timeline query
sql
SELECT s.id AS session_id, s.date, s.location_name, s.conditions,
sc.id AS session_climb_id, sc.attempts, sc.sent, sc.send_style,
sc.high_point, sc.summary,
b.id AS block_id, b.type, b.content, b.media_id
FROM session_climbs sc
JOIN sessions s ON s.id = sc.session_id
LEFT JOIN blocks b ON b.session_climb_id = sc.id
WHERE sc.climb_id = $1 AND s.user_id = $2
ORDER BY s.date DESC, s.created_at DESC, b.position;

Group by session in the API. Compute total attempts from the grouped sessions, not the raw rows, because the join repeats attempts for every block.

UI
Session page: a general notes card, then one card per climb with name, grade, project badge, attempts stepper, sent toggle, highpoint (projects only, see below) and blocks.
Linking notes: a block belongs to the card it was added in. There is no separate tagging step. Provide a "Move to..." action to reassign it.
Add climb picker: ongoing projects, then other unsent climbs, then "Log a new climb" (name, grade, discipline, "make this a project").
Project page: climb details, beta, stats, then the session timeline.
Must work well on a narrow phone screen.
Media

File uploads only; no in-app capture. Store files in Cloudflare R2 in a private bucket and serve them through short-lived signed URLs.

limits (config, keyed by tier):
maxVideoSeconds: 60
maxVideosPerClimbPerSession: 2 # general notes: 2 per session
maxVideoUploadMB: 500
maxPhotoUploadMB: 20
Photos as built (slice 5)
Photos don't use the upload flow below, which is for video. The browser shrinks a photo first, so it goes to the API in one ordinary request and is processed there: no presigned upload, pending status or queue, and the original is never stored. Files are in a private R2 bucket, or in backend/media/ when Media:Provider is Local.
Limits: 20 MB for the file picked, 5 MB and 16 megapixels for what reaches the API. There is no limit on the number of photos yet; a per-user storage cap is needed before public sign-ups.

Upload flow (video)
Client checks type, size and duration, then calls POST /sessions/:id/media.
Server checks ownership and limits, then creates the media (pending) and blocks rows in one transaction. Lock the parent row so parallel requests can't exceed the video cap.
Server returns a presigned PUT URL that expires in about 15 minutes. Generate the storage key on the server; never use the filename.
Client uploads directly to R2, then calls /media/:id/complete.
Server checks the object's real size with a HEAD request, sets uploaded and queues a job.
Worker sets processing, then ready or failed with an error the UI can show.

Moving a video block to another climb must also respect the video cap.

Processing
Video: read the real duration with ffprobe and reject anything over the limit (allow 1 second of tolerance). Then transcode and extract a thumbnail:
ffmpeg -i in -map_metadata -1 \
 -vf "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2" \
 -c:v libx264 -preset medium -crf 26 -maxrate 3M -bufsize 6M -pix_fmt yuv420p \
 -c:a aac -b:a 96k -movflags +faststart out.mp4
Photo: accept JPEG, PNG and WebP. Apply EXIF rotation, resize to 2048px on the long side, output WebP and make a thumbnail.
Strip metadata from both, since phone files can contain GPS location.
Delete the original once processing succeeds.
Cleanup job (daily)
Delete media with no block, and pending media older than 24 hours along with its block.
Delete the R2 objects before the database row, so a failed run can be retried.
Account deletion must remove R2 objects before the user row is deleted.
Build order

Build one slice at a time.

Slice Build Done when

1. Climbs climbs, CRUD, list page, project toggle A climb persists, can be made a project, and is invisible to other users
2. Sessions sessions, session_climbs, picker, logbook One session holds 3 climbs with separate attempts, including a new non-project climb
3. Text notes blocks (text), climb cards, move action Notes stay with the right climb after a refresh and after moving
4. Project page Timeline, stats, beta A project shows its notes from several sessions, with correct attempt totals
5. Photos media, R2 uploads, worker, cleanup A photo uploads, processes and displays; oversized files are rejected
6. Video Transcoding, duration and count limits A 61+ second clip and a third video are both rejected by the server
   Beta maps as built
A map drawn over a climb's own photos, instead of the beta text column. Tables: beta_map_versions (one per session, plus a starting version) and beta_map_nodes.
Current map: the one the climb's latest session (by date) shows, not the one edited last.
Saving: to the session the map was opened from, however old. Its first edit copies the map it shows, and nodes keep their ids.
Each session shows its own version, else the most recent earlier one, else the starting version. So an edit never changes earlier sessions, but later ones without their own version show it too.
Backdated session: changes nothing until it is edited. Changed date: each session keeps its own version, and the current map is that of whichever session is then the latest.
Deleted session: its version goes to the next session if that has none. Otherwise the latest session's map is kept without a session until its next edit, and any other version is deleted.
Nodes: shown as Move 1, Move 2 and so on in order, with an optional title, notes and a photo of their own (beta_map_node_photos), all kept per version.
Editing: only from a session opened from the Sessions page, or from the project page while the climb is in no session. Sessions opened from a project or the logbook are read-only as a whole.
Photos: at most 2 per climb. A removed photo is kept, with its nodes, while any version uses it.

Out of scope for now

Grade conversion, paid tiers, storage quotas, per-attempt records, offline drafts, video trimming, in-app capture, sharing.
Only projects have a beta map.
Highpoints as built
The furthest point reached on a project in one go, instead of the high_point column. Table: high_points, at most one per session_climb, with an optional beta map node, a note and one photo (high_point_photos).
Persistence: a session shows its own highpoint, else the last one set before it. The first change in a session starts from a copy, so earlier sessions never change.
Editing: in any session opened from the Sessions page. Marking a different node clears the note and photo.
Deleted node: the map shows no mark until another node is marked, but keeps the note and photo.
Deleted session: its highpoint goes with it, unless a later session was showing it and takes it over.
