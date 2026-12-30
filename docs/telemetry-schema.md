# Practice telemetry · schema 2 (app 51)

The dataset is opt-in, device-local, and separate for each learner slot. The
app needs no server. Parents may enable the event log in Parent Mode, add
handwriting sketches separately, export JSON without ending a session, stop
collection or delete optional data. Do not commit private exports to GitHub.
The recognizer is geometric; these logs do not automatically train or deploy
a new handwritten-letter classifier.

## Export contract

- `schema: 2`, `appVersion: 51`, `serial`: monotonic counter shared by events
  and examples within this local dataset.
- `events[]`: append-ordered rows. `id` identifies the event; `visit` is a local
  collection session number, not a person or device ID. `tMs` is rounded
  elapsed time since that session's opt-in, not a date/time. `version` identifies
  the app version. Context: `screen`, `pageId` (the writing page event ID),
  `skill` (e.g. lower:O), `mode`, `word`, `phase`, and `support`. The word is
  always a built-in practice word. Null means unavailable or not applicable.
- `examples[]`: separately opted-in, quantized 64×64 whole-letter sketches.
  Includes target, app state, top-ranked letters, `pageId`, `revision`,
  `checkId` (recognition event ID), and optional human-reviewed actual
  `label`. Target/guess is **not** a ground-truth label. Use human labels
  for classifier evaluation, and split data by learner/session before training.
- `inProgress`: optional snapshot of the current attempt on export. It does not
  finalize or duplicate a stored writing event. Whole-letter sketches from
  before sketch opt-in are not retroactively saved.
- `retention`: counts of older events/examples removed to meet the cap; the
  export is a rolling window, not a guaranteed complete lifetime history.
- `diagnostics`: derived counts for product review, not learning grades.

## Event families

| Type | Meaning / useful fields |
|---|---|
| session, consent, visibility | Opt-in start/stop/exit, coarse OS category/touch support, sketch choice, visibility state |
| page, navigation, lesson, blend | Page identity, parent open/close, word/lesson transitions |
| tap, setting | Semantic allowlisted control, dynamic button group/index, pointer/keyboard/programmatic source; safe enum or boolean settings |
| swipe, slider, reveal | Direction and rounded distance, reading progress band, picture reveal trigger |
| stroke | Input kind, maximum simultaneous contacts, end reason, elapsed ms, distinct movement samples, travel, extent, large jumps, longest sample gap. Optional board-relative 0–63 coordinate pairs for this gesture only, with no per-point timestamps or pressure |
| touch, input_blocked, blocked_control | Overlaps, ignored stationary contacts, cancellation, locked/transitioning board or blocked controls |
| recognition | Check or idle trigger, revision, duration, state, recognized letter, ranked competitors, two-way shape scores, per-part coverage and stroke count |
| recognition_runtime, speech_status, app_error | Fixed-category fallback, timeout, cancellation, speech availability, script/resource/promise error; never exception text or stack trace |
| page_retry, writing | Retry reason, attempt outcome, help/check counts, active time, shape, placement, starts/jumps/off-trail and restarts |
| answer_attempt, choice, speech | Answer correctness, eventual first-choice result, and on-device word-match boolean; never transcript or sound |

The 2,400-event / 100-example per learner caps are additionally limited to
350,000 serialized characters; older rows are evicted with counters. Writes
are batched after interactions (400 ms) and flushed on export/stop/page hide.
No event is emitted for each pointer sample. Storage errors stop collection
rather than silently losing new data; export remaining in-memory data.

Schema 1 exports still load. Old events/examples retain their original fields
and may lack event time, page ID or app version. Do not infer missing fields.

## Offline product improvement

Run `python tools/analyze_practice.py path/to/practice-data.json` (no packages
or network). Run separate exports individually unless you have explicitly
identified overlapping exports from the same learner; IDs are not global.
Use the counts to prioritize review: high shape but rejected, input cancels,
loops/retries, blocked taps, repeated taps, recognition latency, and
parent-confirmed mismatches. These are diagnostic signals, not automatically
verified app bugs. Compare by letter, version and support level, then validate
changes against synthetic and held-out human-labeled examples. Never upload
children's samples to the public repository.
