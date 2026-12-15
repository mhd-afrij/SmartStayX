"""Multilingual language detection (English, Tamil, Tanglish) and trip/location helpers."""
import re

_TAMIL_SCRIPT_RE = re.compile(r"[\u0B80-\u0BFF]")
_TANGLISH_MARKERS = {
    "venum", "irukka", "irukku", "evlo", "enna", "eppadi", "sollunga", "pannunga",
    "kaattu", "kedaikuma", "room", "hotel", "la", "kku", "oda", "podu", "inga",
    "unga", "enakku", "naan", "panna", "vendam", "okva", "illaiya",
}


def detect_language(text, explicit_lang=None):
    """Detect 'ta' (Tamil script), 'ta-en' (Tanglish mixed), or 'en' (English)."""
    raw = str(text or "").strip()
    if _TAMIL_SCRIPT_RE.search(raw):
        # Check if substantial Latin words are also present (mixed Tamil + English)
        latin_words = re.findall(r"[A-Za-z]{2,}", raw)
        return "ta-en" if len(latin_words) >= 2 else "ta"

    words = {w.lower() for w in re.findall(r"[A-Za-z]+", raw)}
    # Require at least one Tamil-specific transliteration marker (beyond 'hotel'/'room')
    tamil_only_markers = _TANGLISH_MARKERS - {"hotel", "room"}
    if words & tamil_only_markers:
        return "ta-en"

    if explicit_lang in ("ta", "ta-en", "en"):
        return explicit_lang
    return "en"


def language_instruction(lang_code):
    """Return prompt instruction for consistent response language while preserving hotel names."""
    if lang_code == "ta":
        return (
            "Respond in natural, polite Tamil (தமிழ்). "
            "Preserve official hotel names, room type names, and street addresses in their original spelling."
        )
    if lang_code == "ta-en":
        return (
            "The guest is using Tamil-English mixed language (Tanglish). "
            "Respond clearly in friendly Tamil-English or simple Tamil/English matching their style, "
            "and preserve official hotel names and addresses accurately."
        )
    return "Respond in clear, warm English and preserve official hotel names and addresses accurately."


def round_coordinates(latitude, longitude):
    """Round coordinates to ~1.1 km precision so exact customer location is never exposed."""
    lat = float(latitude)
    lon = float(longitude)
    if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
        raise ValueError("Invalid latitude or longitude range.")
    return round(lat, 2), round(lon, 2)
