# Checkout Desk

Three stays share booking code **B7**. A guest asks for 13:00. At 09:20 the desk authorizes 12:30. Five minutes later it refuses the extra half hour. Which time goes on the Japanese card, and where should the Chinese copy say to leave the key?

[Try the interactive example](https://charim-menu.wanderinginn16.chatgpt.site/checkout-desk.html) or open [demo/index.html](demo/index.html) locally. Select **Refusal**, then **Mix in two incorrect lines**. Choose **Trace time** or **Trace key return** under a flagged line to inspect an exact source value. All four retrieval receipts still verify. The Japanese time and Chinese key location both fail the copy check.

## Reproduce it

Use Node 20+ and npm in a clean checkout. No keys, model, database, account, guest data or network service are needed after dependency installation. The scripts use a temporary workspace under `.work/` with local stdio.

```sh
npm ci --ignore-scripts
npm test
npm run review
npm run replay
npm run variation
```

- **review** pins the shipped [V5 image](evidence/desk.v5), mounts it with `@knolo/mcp`, runs four searches and reads the actual returned objects. It checks each complete byte range against the corresponding [source](handbook/), replays the included bundles, compares CLI output and recomputes all [decisions](evidence/decisions.json).
- **replay** builds and exports a new files-only image with `@knolo/box` from four explicit Markdown files. It checks identical bytes and pins, then exports, verifies and cites four fresh query receipts. New receipt IDs, timestamps and bundle digests are expected.
- **variation** changes E3 to 12:05 in a temporary source copy and repeats the entire retrieval flow. Only two scenarios should change, across all four languages. The key location, other stays, revocation and hold should be unchanged.
- **test** exercises event conflicts, stale records, mixed sources, the JSON interface, all 720 event orderings and all 1,440 candidate approval minutes.

## Try it from an agent host

Call `node scripts/desk.mjs examples/mixed.json` or pass `-` to read one JSON object on stdin. Use a synthetic [context](examples/expired.json) with an optional [set of cards](examples/clean.json). The process runs the four lookups and checks the saved receipts before writing one JSON result. See [lib/adviser.mjs](lib/adviser.mjs) to reuse the decision step in process.

| Input | Output |
| --- | --- |
| Valid context without cards | `draft` and four fixed two-line suggestions |
| [Clean copies](examples/clean.json) | `match` with the governing rule and event IDs |
| [Mixed copies](examples/mixed.json) | `hold` with `ja/departure-line` and `zh/key-line` and the two expected lines |
| [Past coverage](examples/expired.json) | `hold` with `stale-journal` and no suggested copy |

A hold is a valid review result. An input parse or evidence failure exits nonzero without a decision. This teaching fixture uses a fixed UTC+09:00 offset, structured records and exact templates, so a human reviews paraphrases. The sample sends no messages and makes no reservations.

## Trace several requests on one mount

Run `node scripts/batch.mjs examples/shift.json` to review five points in the shift with **four lookups total**. Look for two drafts, one match and two holds. Use `-` for stdin. The command accepts a UTF-8 JSON array of 1–50 synthetic requests, up to 1 MiB in total and 16,384 characters in each compact JSON object. Malformed input or failed evidence checks produce no result on stdout. Invalid booking details in a well-formed request produce an individual hold.

For the third [request](examples/shift.json), inspect `items[2].issues`. The Japanese time and Chinese key instruction point to separate fields. The final field in each list identifies the wording. The earlier fields establish the time or location. The refusal at 09:25 is in `items[2].evidence.passive`. The approval at 09:20 still governs.

The shared `spans` map uses keys such as `journal#/events/4/6`. Take the object named by the journal entry of `sources`, obtain its content from `knolo_get` on the same pin, then read the field as follows.

```js
const {start, end} = batch.spans["journal#/events/4/6"];
const raw = Buffer.from(content, "utf8").subarray(start, end);
console.log(JSON.parse(raw.toString("utf8"))); // 12:30
```

The end is exclusive. Offsets include the source header and locator added by Knolo. The JSON Pointer after `#` is relative to the chapter’s compact `DESK` record. [The indexer](lib/fields.mjs) uses structural positions, so repeated labels or times do not select the first textual match. These are application annotations within each verified object. `npm run review` checks the slices against the actual retrieved bytes.

## Evidence

[Pin](evidence/pin.json) for the shipped image

```text
sha256     cc3f04a7c2c16eb5ea6a69fb38f0c19363847ddd3285a895d905459bcd6be455
stateRoot  sha256-ca1f16e2bae08355369ee0100d5f29af35fc973485d3ce4ab53e119a58b74e7b
```

| Query | Portable bundle | CLI output |
| --- | --- | --- |
| 퇴실시각표 | [calendar](evidence/receipts/calendar.bundle.json) | [verify](evidence/receipts/calendar.verify.json) · [cite](evidence/receipts/calendar.cite.json) |
| "extension decisions" | [extensions](evidence/receipts/extensions.bundle.json) | [verify](evidence/receipts/extensions.verify.json) · [cite](evidence/receipts/extensions.cite.json) |
| 鍵の返却場所 | [cards](evidence/receipts/cards.bundle.json) | [verify](evidence/receipts/cards.verify.json) · [cite](evidence/receipts/cards.cite.json) |
| 退房时间变更记录 | [journal](evidence/receipts/journal.bundle.json) | [verify](evidence/receipts/journal.verify.json) · [cite](evidence/receipts/journal.cite.json) |

To check just one bundle with the locked CLI after installation, run

```sh
npx --no-install knolo receipt verify evidence/receipts/calendar.bundle.json --pack evidence/desk.v5
npx --no-install knolo receipt cite evidence/receipts/calendar.bundle.json --pack evidence/desk.v5
```

A receipt checks retrieval integrity. It cannot establish the truth of a policy, completeness of a fictional journal or accuracy of a translation. Those are separate assumptions and application checks. The offline page embeds a snapshot created with `npm run demo`. Run `node scripts/render-demo.mjs --check` to reproduce it without writing the file.

## Reuse

The [handbook](handbook/) separates a versioned calendar, event semantics, localized text and a deliberately unordered journal. Each chapter contains a single machine-readable `DESK` line. The [resolver](lib/desk.mjs) selects the departure-date policy, scopes the journal by property, label and departure date, ignores future entries and applies the last decisive event. The [source map](evidence/sources.json) associates each chapter with its receipt and object ID.

Built for [Knolo challenge #294, Lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). Uses the upstream [pack sharing](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md), [receipt bundle](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) and [verified answer](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/verified-answer.md) workflows. The independent code, synthetic handbook, example data, image and demonstration in this repository were created with OpenAI Codex and are released under [Apache-2.0](LICENSE). Dependencies retain their own licenses.
