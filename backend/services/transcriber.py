import os
from pathlib import Path


def transcribe(audio_path: Path) -> str:
    """Transcribe audio using Groq Whisper API (preferred) or local Whisper as fallback."""
    groq_api_key = os.getenv("GROQ_API_KEY")

    if groq_api_key:
        return _transcribe_groq(audio_path, groq_api_key)
    else:
        return _transcribe_local(audio_path)


def _transcribe_groq(audio_path: Path, api_key: str) -> str:
    from groq import Groq

    client = Groq(api_key=api_key)
    with open(audio_path, "rb") as f:
        transcription = client.audio.transcriptions.create(
            file=(audio_path.name, f.read()),
            model="whisper-large-v3",
            response_format="text",
        )
    return transcription if isinstance(transcription, str) else transcription.text


def _transcribe_local(audio_path: Path) -> str:
    import whisper

    model = whisper.load_model("base")
    result = model.transcribe(str(audio_path))
    return result["text"]
