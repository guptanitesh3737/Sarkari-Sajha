# Quiz question bank via ChatGPT

Use **[ONE-PROMPT.md](ONE-PROMPT.md)** for the full question bank and **[PYQ-PROMPT.md](PYQ-PROMPT.md)** for real previous-year questions: paste everything below its line into ChatGPT (web search and
file tools on), type `continue` whenever it stops, then upload the `sarkarisajha_quiz_bank.zip` it
gives you to Claude and say "import the quiz bank". Put the zip (or the .jsonl files) in
`docs/quiz-prompts/answers/`.

The unit list inside the prompt is generated from `worker/src/data/syllabus/*.json`.

## Importing (for Claude)
1. Merge and validate ChatGPT's files (they are cumulative snapshots) into `answers/<examId>.jsonl`.
2. `node scripts/build-quiz-bank.mjs` → writes `public/qbank/<examId>.json` (questions, options shuffled)
   and `worker/src/data/quizbank/sets.json` (mock / subject / topic sets). The Worker serves them as
   quiz sets with ids starting `qb-`.
