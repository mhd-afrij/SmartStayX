"""Lists the Gemini models the key in ai-service/.env can actually use.

Run it when GEMINI_MODEL is rejected, then copy a working name into .env:

    .\\venv\\Scripts\\python.exe scripts\\check_gemini.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config.settings import get_settings  # noqa: E402


def main() -> int:
    settings = get_settings()
    if not settings.gemini_api_key:
        print("No GEMINI_API_KEY in ai-service/.env. Create one at https://aistudio.google.com/apikey")
        return 1

    try:
        from google import genai
    except ImportError:
        print("google-genai is missing. Run: .\\venv\\Scripts\\python.exe -m pip install -r requirements.txt")
        return 1

    client = genai.Client(api_key=settings.gemini_api_key)
    print(f"Configured model: {settings.gemini_model}\n")
    print("Models available to this key:")

    current = f"models/{settings.gemini_model}"
    usable = False
    try:
        for model in client.models.list():
            name = getattr(model, "name", "") or ""
            actions = getattr(model, "supported_actions", None) or []
            if "generateContent" in actions or not actions:
                print(f"  {name}")
            if name == current:
                usable = True
    except Exception as exc:  # noqa: BLE001
        print(f"Could not list models: {type(exc).__name__}: {exc}")
        print("Check the key, the network, and your free-tier quota.")
        return 1

    print()
    print("GEMINI_MODEL is valid." if usable else "GEMINI_MODEL was not listed: copy one of the names above into .env.")
    return 0 if usable else 2


if __name__ == "__main__":
    raise SystemExit(main())
