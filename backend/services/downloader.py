import tempfile
import os
from pathlib import Path
import yt_dlp


def download_reel(url: str) -> Path:
    """Download a video from a URL using yt-dlp. Returns path to downloaded video file."""
    tmp_dir = tempfile.mkdtemp()
    output_template = os.path.join(tmp_dir, "video.%(ext)s")

    ydl_opts = {
        "outtmpl": output_template,
        "format": "mp4/bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "quiet": True,
        "no_warnings": True,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([url])
    except yt_dlp.utils.DownloadError as e:
        raise ValueError(f"Could not download reel. It may be private, deleted, or the URL is invalid. ({e})")

    # Find the downloaded file
    for fname in os.listdir(tmp_dir):
        fpath = Path(tmp_dir) / fname
        if fpath.is_file():
            return fpath

    raise ValueError("Download completed but no file was found.")
