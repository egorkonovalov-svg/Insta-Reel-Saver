# ReelMind — Claude Code MVP Prompt

Build a React Native app called **ReelMind** — a personal Instagram Reels knowledge extractor.

## Overview
Users paste an Instagram Reel URL or upload a video file directly. The app downloads/receives the reel, transcribes it using AI, extracts the key actionable tips, and saves everything to a searchable personal library. The goal is to turn a "saved reels black hole" into a usable knowledge base.

---

## Stack
- **Frontend:** React Native (Expo)
- **Backend:** Python (FastAPI)
- **Database & Auth:** Supabase (auth + postgres + storage)
- **AI:** Anthropic Claude API (transcription summary + extraction)
- **Video downloading:** `yt-dlp` python library
- **Audio transcription:** OpenAI Whisper (open source, run locally) or Groq Whisper API (faster, free tier)

---

## Features to build (MVP)

### Auth
- Email/password signup and login via Supabase Auth
- Session persistence on device
- Protected routes — all screens require login

### Home Screen / Library
- Grid or card list of all saved reels
- Each card shows: thumbnail, auto-generated title, tags (as pills), and a 1-line summary
- Search bar at the top — searches across titles, summaries, and tags (full-text search via Supabase)
- Filter by tag
- Tap a card to open the Detail Screen
- Empty state with a clear CTA when no reels saved yet

### Add Reel Screen
- Two input options, toggled with a segmented control: **"Paste Link"** and **"Upload Video"**
- **Paste Link tab:** text input for Instagram URL + "Extract" button
- **Upload Video tab:** file picker (video files only) + "Extract" button. Also accept sharing a video directly to the app from the phone's share sheet (use Expo's `expo-share-intent` or `expo-document-picker`)
- Auto-detect if user has an Instagram URL in clipboard when opening the screen — auto-paste it in the Link tab
- While processing, show a step-by-step status indicator:
  - ⏳ Downloading reel... *(link flow only)*
  - ⏳ Uploading video... *(upload flow only)*
  - 🎙️ Transcribing audio...
  - 🧠 Extracting tips...
  - ✅ Done!
- On success, navigate to the Detail Screen of the newly saved reel
- On error (private reel, bad URL, file too large, etc.), show a clear error message

### Detail Screen
- Thumbnail at the top
- Auto-generated title (editable by user)
- Tags as pills (user can add/remove tags)
- **Key Tips** section — the main value, formatted as clean bullet points extracted by Claude
- **Full Transcript** section — collapsible, shows raw transcription
- Original reel URL with an "Open in Instagram" button (link flow only)
- Delete button (with confirmation)
- Date saved

---

## Backend API (FastAPI)

### `POST /reels/process`

Make this endpoint accept **two input modes:**

**Mode 1 — URL:** `{ url: string, user_id: string }`
- Use `yt-dlp` to download the video to a temp file

**Mode 2 — File upload:** multipart form data with `video` file + `user_id`
- Accept the uploaded file directly, save to a temp file
- Skip the yt-dlp step entirely
- Set a **50MB file size limit** and validate that the uploaded file is a video (check MIME type)

After receiving the video via either mode, both flows follow the same pipeline:

1. Extract audio from video using `ffmpeg`
2. Extract thumbnail using `ffmpeg` (grab frame at 1 second): `ffmpeg -ss 1 -i video.mp4 -frames:v 1 thumbnail.jpg`
3. Transcribe audio using Whisper (local) or Groq Whisper API
4. Send transcript to Claude API with this system prompt:

```
You are a knowledge extractor. Given a transcript from an Instagram Reel, extract the useful information.

Return a JSON object with:
- "title": a short, descriptive title (max 8 words)
- "summary": one sentence describing what this reel is about
- "tips": an array of 3-7 clear, actionable bullet points extracted from the content. Each tip should be a complete, standalone sentence.
- "tags": an array of 2-5 lowercase tags categorizing the content (e.g. "fitness", "cooking", "finance", "productivity", "mindset")
- "actionability_score": integer 1-5, how actionable/useful the content is

Return only valid JSON, no markdown, no explanation.
```

5. Upload thumbnail to Supabase Storage
6. Save everything to the `reels` table in Supabase
7. Return the full reel object

### `GET /reels?user_id=`
Returns all reels for a user, ordered by `created_at` desc

### `DELETE /reels/:id`
Deletes a reel and its thumbnail from storage

### `PATCH /reels/:id`
Updates title and/or tags

---

## Supabase Schema

```sql
create table reels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  url text,
  title text,
  summary text,
  transcript text,
  tips jsonb,           -- array of strings
  tags jsonb,           -- array of strings
  thumbnail_url text,
  actionability_score int,
  created_at timestamptz default now()
);

-- enable RLS
alter table reels enable row level security;

create policy "Users can only access their own reels"
  on reels for all
  using (auth.uid() = user_id);

-- full text search index
create index reels_search_idx on reels
  using gin(to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,'') || ' ' || coalesce(transcript,'')));
```

---

## Environment Variables

**Backend `.env`:**
```
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
ANTHROPIC_API_KEY=
GROQ_API_KEY=        # optional, for Whisper via Groq
```

**Frontend `.env`:**
```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_API_URL=  # your FastAPI backend URL
```

---

## Project Structure

```
reelmind/
├── frontend/                   # Expo React Native app
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login.tsx
│   │   │   └── signup.tsx
│   │   ├── (app)/
│   │   │   ├── index.tsx        # Library screen
│   │   │   ├── add.tsx          # Add reel screen
│   │   │   └── reel/[id].tsx    # Detail screen
│   │   └── _layout.tsx
│   ├── components/
│   │   ├── ReelCard.tsx
│   │   ├── TagPill.tsx
│   │   └── StatusStepper.tsx
│   └── lib/
│       ├── supabase.ts
│       └── api.ts
│
└── backend/                    # FastAPI app
    ├── main.py
    ├── routers/
    │   └── reels.py
    ├── services/
    │   ├── downloader.py        # yt-dlp logic
    │   ├── transcriber.py       # Whisper logic
    │   └── extractor.py         # Claude API logic
    └── requirements.txt
```

---

## Important Implementation Notes
- Handle private/deleted reels gracefully — yt-dlp will fail, catch the error and return a user-friendly message
- Processing can take 20-40 seconds — the status stepper is important UX, don't skip it
- Store the original URL but never re-download — all data lives in Supabase after first processing
- Whisper local model: use `base` or `small` for speed on MVP
- Claude model to use: `claude-sonnet-4-20250514`
- Use Expo Router for navigation
- Use Expo's `Clipboard` API to auto-detect if user has a reel URL copied when opening the Add screen — auto-paste it for convenience
- Clean up all temp files (video, audio, thumbnail) after processing is complete

---

Start by scaffolding the project structure, setting up Supabase, then build the backend first, then the frontend.
