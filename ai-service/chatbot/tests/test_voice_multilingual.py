"""Tests for Phase 6: Multilingual detection (TA/EN/Tanglish), Trip Planner, and Location Search."""
import sys
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import MagicMock, patch

CHATBOT_DIR = Path(__file__).resolve().parent.parent
if str(CHATBOT_DIR) not in sys.path:
    sys.path.insert(0, str(CHATBOT_DIR))

import mcp_server  # noqa: E402
import voice_multilingual  # noqa: E402

FUTURE_IN = (date.today() + timedelta(days=10)).isoformat()
FUTURE_OUT = (date.today() + timedelta(days=13)).isoformat()


def _mock_resp(status_code=200, json_data=None):
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = json_data or {}
    return resp


class VoiceMultilingualTests(unittest.TestCase):
    def test_language_detection_english_tamil_tanglish_and_noisy(self):
        self.assertEqual(voice_multilingual.detect_language("I need a hotel in Colombo"), "en")
        self.assertEqual(voice_multilingual.detect_language("கொழும்பில் ஒரு ஹோட்டல் வேண்டும்"), "ta")
        self.assertEqual(voice_multilingual.detect_language("Colombo la oru hotel venum"), "ta-en")
        self.assertEqual(voice_multilingual.detect_language("... uhh   hotel   near   beach ???"), "en")

    def test_language_instruction_preserves_hotel_names(self):
        ta_inst = voice_multilingual.language_instruction("ta")
        self.assertIn("Tamil", ta_inst)
        self.assertIn("Preserve official hotel names", ta_inst)

    def test_trip_planner_returns_labeled_estimated_cost(self):
        with patch("mcp_server.requests.request", return_value=_mock_resp(200, {
            "hotels": [{"_id": "507f1f77bcf86cd799439011", "name": "Galle Heritage", "city": "Galle", "rating": 4.9}]
        })), patch("mcp_server.retrieve_knowledge", return_value=[
            {"title": "Galle Fort", "content": "Historic fort", "source": "kb:1"}
        ]):
            res = mcp_server.plan_trip(
                destination="Galle",
                check_in_date=FUTURE_IN,
                check_out_date=FUTURE_OUT,
                budget=600,
                travelers=2,
                interests="history beach",
            )
        self.assertTrue(res["ok"])
        data = res["data"]
        self.assertEqual(data["nights"], 3)
        self.assertTrue(data["estimated_cost"]["is_estimated"])
        self.assertIn("Estimated", data["estimated_cost"]["label"])
        self.assertEqual(len(data["suggested_itinerary"]), 3)

    def test_location_search_rounds_coordinates_for_privacy(self):
        with patch("mcp_server.requests.request", return_value=_mock_resp(200, {
            "hotels": [{"_id": "507f1f77bcf86cd799439011", "name": "Colombo Coast", "city": "Colombo", "rating": 4.7}]
        })) as mock_req:
            res = mcp_server.search_hotels_by_location(latitude=6.9271, longitude=79.8612)
        self.assertTrue(res["ok"])
        called_params = mock_req.call_args.kwargs["params"]
        self.assertEqual(called_params["lat"], 6.93)
        self.assertEqual(called_params["lng"], 79.86)
        self.assertIn("rounded", res["data"]["location_privacy"])

        bad = mcp_server.search_hotels_by_location(latitude=120.0, longitude=79.8)
        self.assertFalse(bad["ok"])
        self.assertEqual(bad["error"]["code"], "VALIDATION_ERROR")


if __name__ == "__main__":
    unittest.main()
