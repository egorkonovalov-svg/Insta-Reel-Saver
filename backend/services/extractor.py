import os
import json
import google.generativeai as genai


SYSTEM_PROMPT = """You are a knowledge extractor. Given a transcript from an Instagram Reel, extract the useful information.

Return a JSON object with:
- "title": a short, descriptive title (max 8 words)
- "summary": one sentence describing what this reel is about
- "tips": an array of 3-7 clear, actionable bullet points extracted from the content. Each tip should be a complete, standalone sentence.
- "tags": an array of 2-5 lowercase tags categorizing the content (e.g. "fitness", "cooking", "finance", "productivity", "mindset")
- "actionability_score": integer 1-5, how actionable/useful the content is

Return only valid JSON, no markdown, no explanation."""


def extract_knowledge(transcript: str) -> dict:
    """Send transcript to Google Generative AI and return structured knowledge extraction."""
    genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))
    model_name = os.getenv("GOOGLE_MODEL", "gemini-2.0-flash")

    model = genai.GenerativeModel(
        model_name=model_name,
        system_instruction=SYSTEM_PROMPT,
    )

    response = model.generate_content(f"Transcript:\n\n{transcript}")

    raw = response.text.strip()
    return json.loads(raw)
