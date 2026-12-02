# Validation notes

`hermes plugins validate . --install-deps` passes on the installed Hermes 0.23.6 environment. The compatibility floor remains >=0.23.3; validation on the catalog PR’s Hermes version is a separate CI result.

The security scanner reports **caution**, not a clean verdict:
- `invisible_unicode`: upstream `clean()` preserves U+200C/U+200D for legitimate scripts/emoji. Those literals occur in the vendored source and readable renderer bundles. Other format/control characters are removed by that function.
- `sudo_usage`: upstream classification source recognizes command wrapper names and includes explanatory examples. It does not execute commands; this port uses only the pure renderer/formatting exports.

These findings are retained and disclosed rather than suppressed. Reviewers should inspect the pinned source and reproduce validation. Version 0.2.0 adds native account-limit RPCs (Hermes may contact the provider) and an explicit opt-in fixed quota-cache CLI RPC. No direct credential reads, arbitrary shell commands, core overrides, injected scripts or self-updating code are used. Quota routes are exact connection/profile matches and results are isolated by session as well. Native text is not parsed into invented percentages.

New settings and provider mapping use validated data, bounded provider IDs and exact connection/profile/session metadata queries. TUI settings only write the selected profile’s plugin data; the classic status command is read-only. Clock updates reuse stable SVG markup; activity changes redraw.

The feature UI was also mounted with real React in an isolated browser and a synthetic SDK: settings/manual theme, collapsed quota, SMIL off, and SVG DOM identity across clock ticks were exercised. The terminal card was rendered with the actual Hermes Ink renderer in scratch, with a minimal border wrapper; this is not a full live TUI shell hot-load test.

Tests cover mocked Desktop SDK behavior and a real Python plugin loader in an isolated home; they do not certify every live Desktop/TUI platform or gateway combination.

## 0.3.0 verification evidence

- All 16 root Node suites run through `node scripts/test.mjs`; Python suite has 13 cases. Build artifacts were checked for deterministic rebuilding; clean-checkout and isolated-home checks are required again before publication.
- The committed `tests/browser/` harness mounts the shipped plugin with real React and React Query, with synthetic public-SDK routes. `await runLotMapChecks()` exercises 13 browser assertions: Settings/close reachability, account selection, selected-account quota isolation, Weekly labels, synchronization to a second mounted view, Comparison table, stale/denied/empty sources, no uncaught errors and no horizontal overflow.
- Responsive DOM checks exercised Settings at 320/390/768/1200px, short viewport and enlarged text. Narrow panes switch Controls/Preview tabs; wide panes show both; controls scroll independently and Close stays reachable. These checks are isolated-browser evidence, not a blanket live Hermes/TUI certification.
- Real cached metadata was read through `hermes quota status --json --cached` only, with no refresh/provider network calls. Seven normalized finite windows matched source percentages/reset timestamps; reports contained counts only. Real account values/identifiers were not added to fixtures or screenshots.
- Nested/flattened account IDs, duplicate labels, expired Session versus still-valid Weekly, per-record timestamps, malformed/unknown data, custom account filters, DST and 24-hour clocks have dedicated regression cases. Anonymous nested records are explicitly unverified and cannot become persistent custom selections.
- Settings preview is labelled synthetic. Changing visibility/layout never changes the separate quota plugin’s collection, active provider or account. Closing/hiding panels does not bypass Hermes approvals. No self-updating code, direct auth-store reads, core patches or SDK-surface workarounds were added.
