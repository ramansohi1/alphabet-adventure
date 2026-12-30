"""Synthetic-only regression tests for the offline telemetry reader."""
import unittest
from analyze_practice import summarize


class AnalyzeTest(unittest.TestCase):
    def test_v2(self):
        export = {"schema": 2, "events": [
            {"type": "tap", "action": "check-pencil", "visit": 1, "tMs": 100},
            {"type": "tap", "action": "check-pencil", "visit": 1, "tMs": 300},
            {"type": "stroke", "skill": "lower:O", "reason": "cancel"},
            {"type": "recognition", "skill": "lower:O", "state": "uncertain", "shape": 96, "durationMs": 1700},
            {"type": "writing", "skill": "lower:O", "outcome": "uncertain", "version": 51},
        ], "examples": [{"target": "lower:O", "state": "uncertain", "label": "o"}]}
        report = summarize(export)
        self.assertEqual(report["rapid_repeat_controls"]["check-pencil"], 1)
        self.assertEqual(report["by_skill"]["lower:O"]["checks_or_summaries"], 1)
        self.assertEqual(report["by_skill"]["lower:O"]["high_shape_not_accepted"], 1)
        self.assertEqual(report["by_skill"]["lower:O"]["interrupted_strokes"], 1)
        self.assertEqual(report["parent_confirmed"]["target_drawn_not_accepted"], 1)

    def test_v1(self):
        report = summarize({"schema": 1, "events": [{"type": "writing", "skill": "lower:O", "outcome": "uncertain", "shape": 100}], "examples": []})
        self.assertEqual(report["by_skill"]["lower:O"]["high_shape_not_accepted"], 1)


if __name__ == "__main__":
    unittest.main()
