#!/usr/bin/env python3
"""Read a local v1/v2 practice export; print diagnostics without any network."""
import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path


def summarize(data):
    if not isinstance(data, dict) or data.get("schema") not in (1, 2):
        raise ValueError("Unsupported practice schema")
    events = [e for e in data.get("events", []) if isinstance(e, dict)]
    examples = [e for e in data.get("examples", []) if isinstance(e, dict)]
    checks = [e for e in events if e.get("type") == "recognition"]
    old = [e for e in events if e.get("type") == "writing" and e.get("outcome") and not e.get("version")]
    strokes = [e for e in events if e.get("type") == "stroke"]
    per_skill = defaultdict(Counter)
    for e in old + checks:
        key = e.get("skill") or "unknown"
        state = e.get("state", e.get("outcome"))
        per_skill[key]["checks_or_summaries"] += 1
        per_skill[key][str(state)] += 1
        if state != "correct" and isinstance(e.get("shape"), (int, float)) and e["shape"] >= 90:
            per_skill[key]["high_shape_not_accepted"] += 1
        if isinstance(e.get("durationMs"), (int, float)) and e["durationMs"] >= 1500:
            per_skill[key]["slow_checks"] += 1
    for e in strokes:
        key = e.get("skill") or "unknown"
        per_skill[key]["strokes"] += 1
        if e.get("reason") in ("cancel", "lost-capture", "background", "dialog", "page-change"):
            per_skill[key]["interrupted_strokes"] += 1
    taps = Counter()
    repeat = Counter()
    previous = None
    for e in events:
        if e.get("type") != "tap" or e.get("source") == "programmatic":
            continue
        action = str(e.get("action", "unknown"))
        taps[action] += 1
        if previous and previous.get("visit") == e.get("visit") and previous.get("action") == action and previous.get("index") == e.get("index"):
            a, b = previous.get("tMs"), e.get("tMs")
            if isinstance(a, (int, float)) and isinstance(b, (int, float)) and 0 <= b-a <= 700:
                repeat[action] += 1
        previous = e
    confirmed = Counter()
    for e in examples:
        label, target = e.get("label"), e.get("target")
        if not isinstance(label, str) or len(label) != 1 or not isinstance(target, str) or ":" not in target:
            continue
        kind, letter = target.split(":", 1)
        expected = letter.lower() if kind == "lower" else letter.upper()
        confirmed["labeled"] += 1
        if label == expected and e.get("state") != "correct":
            confirmed["target_drawn_not_accepted"] += 1
        if label != expected and e.get("state") == "correct":
            confirmed["other_letter_accepted"] += 1
    return {
        "schema": data["schema"], "events": len(events), "drawings": len(examples),
        "event_types": dict(Counter(e.get("type", "unknown") for e in events)),
        "controls": dict(taps), "rapid_repeat_controls": dict(repeat),
        "touch_actions": dict(Counter(e.get("action", "unknown") for e in events if e.get("type") == "touch")),
        "input_block_reasons": dict(Counter(e.get("reason", "unknown") for e in events if e.get("type") in ("blocked_control", "input_blocked"))),
        "runtime_actions": dict(Counter(e.get("action", e.get("kind", "unknown")) for e in events if e.get("type") in ("recognition_runtime", "speech_status", "app_error"))),
        "by_skill": {k: dict(v) for k, v in sorted(per_skill.items())},
        "parent_confirmed": dict(confirmed),
        "retention": data.get("retention"),
        "has_in_progress": "inProgress" in data,
        "note": "Diagnostic signals only; unlabeled sketches are not ground truth. Legacy writing rows are summaries, not individual checks."
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path, help="One local practice JSON export")
    args = parser.parse_args()
    try:
        data = json.loads(args.file.read_text(encoding="utf-8"))
        print(json.dumps(summarize(data), indent=2, ensure_ascii=False))
    except (OSError, ValueError, TypeError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
