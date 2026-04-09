import os
import json
import anthropic


SYSTEM_PROMPT = """You are a knowledge extractor. Given a transcript from an Instagram Reel, extract the useful information.

Return a JSON object with:
- "title": a short, descriptive title (max 8 words)
- "summary": one sentence describing what this reel is about
- "tips": an array of 3-7 clear, actionable bullet points extracted from the content. Each tip should be a complete, standalone sentence.
- "tags": an array of 2-5 lowercase tags categorizing the content (e.g. "fitness", "cooking", "finance", "productivity", "mindset")
- "actionability_score": integer 1-5, how actionable/useful the content is

Return only valid JSON, no markdown, no explanation."""


def extract_knowledge(transcript: str) -> dict:
    """Send transcript to Claude and return structured knowledge extraction."""
    client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=1024,
        system=SYSTEM_PROMPT,
        messages=[
            {"role": "user", "content": f"Transcript:\n\n{transcript}"}
        ],
    )

    raw = message.content[0].text.strip()
    return json.loads(raw)
