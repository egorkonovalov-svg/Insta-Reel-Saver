import os
import tempfile
import shutil
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel
import ffmpeg
from supabase import create_client

from services.downloader import download_reel
from services.transcriber import transcribe
from services.extractor import extract_knowledge

router = APIRouter()

ALLOWED_MIME_TYPES = {"video/mp4", "video/quicktime", "video/x-msvideo", "video/webm", "video/mpeg"}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB


def get_supabase():
    return create_client(
        os.getenv("SUPABASE_URL"),
        os.getenv("SUPABASE_SERVICE_ROLE_KEY"),
    )


def extract_audio(video_path: Path, output_path: Path):
    """Extract audio from video to mp3."""
    (
        ffmpeg
        .input(str(video_path))
        .output(str(output_path), acodec="libmp3lame", ac=1, ar="16000", loglevel="error")
        .overwrite_output()
        .run()
    )


def extract_thumbnail(video_path: Path, output_path: Path):
    """Extract frame at 1 second as thumbnail."""
    (
        ffmpeg
        .input(str(video_path), ss=1)
        .output(str(output_path), vframes=1, loglevel="error")
        .overwrite_output()
        .run()
    )


def process_video(video_path: Path, user_id: str, url: Optional[str] = None) -> dict:
    """Full processing pipeline: audio → thumbnail → transcribe → extract → save."""
    tmp_dir = video_path.parent
    audio_path = tmp_dir / "audio.mp3"
    thumb_path = tmp_dir / "thumbnail.jpg"

    try:
        # Extract audio and thumbnail
        extract_audio(video_path, audio_path)
        extract_thumbnail(video_path, thumb_path)

        # Transcribe
        transcript = transcribe(audio_path)

        # Extract knowledge with Claude
        knowledge = extract_knowledge(transcript)

        # Upload thumbnail to Supabase Storage
        supabase = get_supabase()
        thumb_bytes = thumb_path.read_bytes()
        storage_path = f"{user_id}/{knowledge['title'][:30].replace(' ', '_')}.jpg"
        supabase.storage.from_("thumbnails").upload(
            path=storage_path,
            file=thumb_bytes,
            file_options={"content-type": "image/jpeg", "upsert": "true"},
        )
        thumbnail_url = f"{os.getenv('SUPABASE_URL')}/storage/v1/object/public/thumbnails/{storage_path}"

        # Save to database
        reel_data = {
            "user_id": user_id,
            "url": url,
            "title": knowledge.get("title"),
            "summary": knowledge.get("summary"),
            "transcript": transcript,
            "tips": knowledge.get("tips"),
            "tags": knowledge.get("tags"),
            "thumbnail_url": thumbnail_url,
            "actionability_score": knowledge.get("actionability_score"),
        }
        result = supabase.table("reels").insert(reel_data).execute()
        return result.data[0]

    finally:
        # Clean up temp files
        shutil.rmtree(tmp_dir, ignore_errors=True)


# ── Endpoints ──────────────────────────────────────────────────────────────────

class ProcessUrlRequest(BaseModel):
    url: str
    user_id: str


@router.post("/process")
async def process_reel(
    # File upload params (multipart)
    video: Optional[UploadFile] = File(None),
    user_id_form: Optional[str] = Form(None, alias="user_id"),
    # JSON body handled separately via dependency
):
    """Process a reel from either a URL (JSON body) or an uploaded video file (multipart)."""
    if video is not None:
        # File upload mode
        if not user_id_form:
            raise HTTPException(status_code=422, detail="user_id is required")
        if video.content_type not in ALLOWED_MIME_TYPES:
            raise HTTPException(status_code=422, detail=f"Invalid file type: {video.content_type}. Only video files are accepted.")

        contents = await video.read()
        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(status_code=413, detail="File too large. Maximum size is 50MB.")

        tmp_dir = tempfile.mkdtemp()
        suffix = Path(video.filename).suffix if video.filename else ".mp4"
        video_path = Path(tmp_dir) / f"video{suffix}"
        video_path.write_bytes(contents)

        try:
            reel = process_video(video_path, user_id_form, url=None)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")

        return reel
    else:
        raise HTTPException(status_code=422, detail="Either a video file or JSON body with url is required")


@router.post("/process/url")
async def process_reel_url(body: ProcessUrlRequest):
    """Process a reel from an Instagram (or other) URL."""
    try:
        video_path = download_reel(body.url)
        reel = process_video(video_path, body.user_id, url=body.url)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")

    return reel


@router.get("")
async def get_reels(user_id: str = Query(...)):
    """Return all reels for a user ordered by created_at desc."""
    supabase = get_supabase()
    result = (
        supabase.table("reels")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    return result.data


class UpdateReelRequest(BaseModel):
    title: Optional[str] = None
    tags: Optional[list] = None


@router.patch("/{reel_id}")
async def update_reel(reel_id: str, body: UpdateReelRequest):
    """Update title and/or tags for a reel."""
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=422, detail="Nothing to update")

    supabase = get_supabase()
    result = supabase.table("reels").update(updates).eq("id", reel_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Reel not found")
    return result.data[0]


@router.delete("/{reel_id}")
async def delete_reel(reel_id: str):
    """Delete a reel and its thumbnail from storage."""
    supabase = get_supabase()

    # Fetch reel to get thumbnail path
    result = supabase.table("reels").select("thumbnail_url").eq("id", reel_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Reel not found")

    thumbnail_url = result.data[0].get("thumbnail_url", "")

    # Delete thumbnail from storage
    if thumbnail_url:
        base = f"{os.getenv('SUPABASE_URL')}/storage/v1/object/public/thumbnails/"
        if thumbnail_url.startswith(base):
            storage_path = thumbnail_url[len(base):]
            supabase.storage.from_("thumbnails").remove([storage_path])

    # Delete row
    supabase.table("reels").delete().eq("id", reel_id).execute()
    return {"success": True}
