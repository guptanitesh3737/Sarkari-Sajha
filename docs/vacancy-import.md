# Importing official vacancies

Open government vacancies are kept in [scripts/vacancies/official-vacancies.json](../scripts/vacancies/official-vacancies.json)
and written to Firestore `vacancies/{id}` by [scripts/import-vacancies.ts](../scripts/import-vacancies.ts).
The site and the Flutter app read them through the Worker API (`/api/vacancies`), so no deploy is needed.

## Rules for the data file

- Only official sources: psc.gov.np, the provincial PSC sites (ppsc.<province>.gov.np, psc.koshi.gov.np,
  psc.sudurpashchim.gov.np), tsc.gov.np, nepalpolice.gov.np, apf.gov.np, nepalarmy.mil.np, the banks' and
  corporations' own career pages, university service commissions. No aggregators.
- One record per post (or per closely related post group) in a notice. `official_source_url` is the notice PDF.
- Give every date in BS and AD (`deadline_bs` / `deadline_ad`, `double_fee_deadline_*`, `published_*`, `exam_date_*`).
  Convert with the `nepali-date-converter` npm package, e.g.
  `node -e "const ND=require('nepali-date-converter').default;console.log(new ND(2083,8-1,29).toJsDate())"` (month is 0-based).
- `number_of_posts` counts posts open to the public (open + inclusive quotas). Internal-only / promotion posts go in `description`.
- Ids are stable (`off_<org>_<notice>_<post>`), so re-running updates in place.

## Re-running

```bash
npx tsx scripts/import-vacancies.ts                       # dry run: validates, prints open/closed table
npx tsx scripts/import-vacancies.ts --yes                 # write to live Firestore
npx tsx scripts/import-vacancies.ts --yes --archive-missing   # also hide imported notices removed from the file
```

Live writes need `FIREBASE_SERVICE_ACCOUNT` (JSON or base64) or `GOOGLE_APPLICATION_CREDENTIALS` in `.env`.
For the emulator set `FIRESTORE_EMULATOR_HOST=localhost:8080` instead.

Status is computed from dates: the last date to apply is the double-fee deadline when there is one.
A notice past that date is stored as `expired`, and the site re-derives this on every read, so closed
notices flip to "closed" on their own. The API caches the list for 60 s.

## Suggested routine (weekly, or every Thursday when PSC publishes its bulletin)

1. Check each source's advertisement page for notices published since the last run.
2. Add new records to the JSON (and leave closed ones; they show as closed until you remove them).
3. Dry run, check the table, then `--yes`.

## Import log

- 2026-12-08: first import of the 32 records in the JSON (PSC 789, Gandaki 203, Bagmati 101, NRB, Nepali Army,
  Purbanchal, RAHS, AFU). Because there was no service account on the machine, the docs were written through the
  Firebase MCP (same shape `--emit` produces). The 10 old sample seed notices (`vac_psc_001` … `vac_hlth_010`) were
  set to `status: archived`. From now on use the script with a service account.
