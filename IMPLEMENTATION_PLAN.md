# A-level past paper revision app

**Status — proposal only.** The first release should let one learner import a question bank, practise offline, mark their work and share a selected history with an AI tutor.

## What a study session looks like

1. **Find a question.** The library opens with all questions. Search question text, browse paginated results or filter by exam board, subject, topic, subtopic, marks (exact or range), type, origin and extra tags. Show matching counts and dependent topic choices. Combine different filters with AND and choices within one filter with OR. Show a reset action when nothing matches.
2. **Choose or shuffle.** Open any result or start a shuffled session from the matching IDs. Keep filters when returning to the library. Avoid repeats until the pool is exhausted, then offer to reshuffle. Skipping a question records no score.
3. **Attempt.** Show the question, diagrams, available marks and source label. Keep answers hidden. For MCQs, present four keyboard-selectable options and check the selection on submission. For calculations and written responses, let the learner work on paper and press **Reveal answer**.
4. **Review.** Show the correct answer and marking criteria. Give the learner two separately expandable sections. **Worked solution / model answer** shows the full response. **How to recognise the method** pairs each clue in the question with the decision it supports and explains why. For example, “from rest” tells you to set initial velocity to zero before choosing an equation.
5. **Mark and continue.** Suggest the MCQ score and let the learner confirm or edit it. Accept whole marks from zero through the maximum. When marks are lost, offer multiple error labels including arithmetic, method, misreading, knowledge gap, units, rounding, time pressure, unsure and other. Allow an optional note. Save once per attempt and preserve later retries separately.

## Proposed architecture

Use Electron with React and TypeScript for one desktop interface on Arch Linux, macOS and Windows. The bundled browser keeps maths rendering consistent across systems at the cost of larger downloads. Use a pinned Electron version with built-in Node SQLite support. Keep database and file operations in the main process, with a narrow, validated preload API and renderer isolation.

Store SQLite in the operating system's per-user app data directory. Bundle fonts and KaTeX for offline use. Render restricted Markdown with raw HTML disabled. Support local PNG/JPEG diagrams with alternative text in imported packs. Block remote resources and paths outside the pack. No account, cloud sync or AI key is required. Offer a database and media backup before migrations and a restore flow for moving between computers.

## Implementation order and acceptance checks

### 1. Establish the question format and importer

- Publish a versioned JSON Schema, a subject/board/topic vocabulary and sample packs covering all three types. Use the same validator in a command-line check for agents and the desktop importer.
- Accept a standalone JSON file or a folder with questions.json and local media. Preview questions, warnings and duplicates before committing a batch. Report invalid fields by question ID and path. Roll back a failed import.
- Store questions by stable ID and revision, with indexed metadata, tags and topic paths. A question can cover several subtopics. Reimporting identical data does nothing. Reject changed content at the same revision. Preserve old revisions for previous attempts.
- Require source details for past papers and visibly distinguish generated material. Flag matching source references and similar stems for review. Structural checks cannot establish academic accuracy, so show the solution and source in the import preview.
- Verify valid imports, repeated imports, conflicting revisions, missing diagrams, invalid answer keys, incorrect mark totals and recovery after a failed batch.

### 2. Build the library and practice screens

Implement the session above against SQLite. Treat an independently markable subpart as one record with all necessary shared context. Link related parts by group ID and order. Include any earlier result needed to attempt a part independently. Test combined filters, an empty bank, a one-question pool, all three reveal flows, keyboard navigation and answer visibility when switching questions.

### 3. Record progress and export for analysis

Keep an append-only attempts table with a unique attempt ID, UTC timestamp, session ID, question ID and revision, selected MCQ option if applicable, marks earned and available, error labels and optional note. Verify scores and history survive a restart and a question correction.

Offer a date- and subject-filtered JSON export with a schema version, attempt rows and a dictionary of referenced question revisions containing board, subject, topic paths, tags, origin and type. Include totals by topic and error counts. Count each attempt once in overall totals even when topics overlap. Keep notes and question text opt-in. Preview the export before saving locally. The learner chooses what to send to an external agent.

Check a two-attempt fixture scoring 1/2 and 3/3 exports as 4/5, retains both attempts, and omits private notes by default.

Suggested request to accompany the export:

> Identify my weakest topics using marks lost, frequency of errors and recent trends. Separate first attempts from retries. Cite sample sizes and question IDs, flag thin evidence and suggest three practice sessions using filters available in the app. Do not infer a specific mistake from a score alone.

### 4. Package and verify on each platform

Use Electron Builder for an Arch Linux AppImage, macOS DMG and Windows installer. Document Arch FUSE requirements and test extracted launch where needed. Build on matching operating systems and document signing requirements for distribution. On each target, install, launch offline, import the same pack, practise all three types, restart, verify history, export and restore a backup. Record platform results separately before claiming support.

## Copyable prompt for a question-writing agent

Replace the bracketed inputs. The example is a proposed import contract. Once the schema exists, provide it and the current vocabulary to the agent alongside this prompt.

```text
Prepare [COUNT] A-level questions for [BOARD AND SPECIFICATION], [SUBJECT],
[TOPIC / SUBTOPICS], [TYPES AND MARK RANGE]. Use batch ID [UNIQUE BATCH ID].
Mode is [ai_generated or past_paper]. Inputs are [SOURCE MATERIAL OR NONE].
Use the provided schema and vocabulary when supplied.

Return one UTF-8 JSON object only, without Markdown fences or commentary.
Use this exact shape, replacing the example content and extending questions
to the requested count. Use a unique stable ID per item, beginning with the
batch ID. Start new items at revision 1.

{
  "schemaVersion": 1,
  "questions": [
    {
      "id": "demo-001",
      "revision": 1,
      "board": "AQA",
      "specification": "7408",
      "subject": "Physics",
      "topics": [{"topic": "Mechanics", "subtopic": "Momentum"}],
      "tags": ["SI units"],
      "type": "calculation",
      "origin": "ai_generated",
      "source": null,
      "groupId": null,
      "partOrder": null,
      "marks": 2,
      "stem": "A 0.40 kg ball travels east at 5.0 m/s. Calculate its momentum, including direction.",
      "media": [],
      "options": [],
      "correctOption": null,
      "answer": "2.0 kg m/s east",
      "solution": "Use $p=mv$. Substituting gives $p=0.40 \\times 5.0=2.0$ kg m/s. Momentum points east because the velocity points east.",
      "recognition": [
        {"clue": "Momentum with mass and velocity given", "action": "Use p = mv because these are exactly the quantities in the definition of momentum."},
        {"clue": "Including direction", "action": "Carry the direction of velocity into the answer because momentum is a vector and mass is positive."}
      ],
      "marking": [
        {"criterion": "Uses p = mv with the given values.", "marks": 1},
        {"criterion": "Gives 2.0 kg m/s east.", "marks": 1}
      ]
    }
  ]
}

Rules:
- For ai_generated, write original exam-style questions. Set source to null.
  The board indicates syllabus alignment. Never invent paper references.
- For past_paper, use only supplied authorised paper and mark scheme material.
  Preserve the actual wording, values, options and marks. Set source to an
  object with string keys year, session, paper, question and markSchemeRef.
  Identify the exact part and scheme page. Write your own explanation.
  If essential evidence or assets are missing, ask for them before producing
  the pack. Never fill gaps with invented past-paper content.
- Use type mcq, written or calculation. For mcq use four distinct strings
  in options in A-D order, exactly one correctOption letter A-D, and give
  the correct text in answer. Explain why each distractor fails in solution.
  Otherwise use [] and null respectively. For written give a concise answer
  summary and a full-mark model response in solution. For calculation show
  formula choice, substitutions, working, rounding and units as applicable.
- Supply a recognition entry for each important decision. Quote a real clue
  and explain what to do and why. Avoid generic advice.
- Give positive integer marks and marking criteria totalling that score.
  For level-based essays use one holistic criterion worth the maximum with
  band guidance. Distinguish suggested criteria from official guidance.
- Keep each item independently answerable. For linked parts use a shared
  groupId string and consecutive integer partOrder starting at 1.
  Reference only supplied media as {"path":"media/fig1.png","alt":"..."}.
  Use Markdown and $...$ for maths. Escape backslashes correctly in JSON.
- Independently solve each item again. Check accuracy, level, ambiguity,
  answer key, mark totals, duplicates, JSON parsing and schema compliance.
  Correct problems before returning the pack. Do not write to the database.
```
