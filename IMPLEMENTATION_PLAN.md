# A-level past paper revision app

**Original implementation plan.** See README.md for current controls and workflows. The first release should let one learner import a question bank, practise offline, mark their work and share a selected history with an AI tutor.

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

Export one compact record per question revision in the selected time and subject range. Include the stem, subject, available marks, MCQ choices and key where applicable, and an ordered list of answers with scores and tagged errors. Include notes only when requested. Keep identifiers, dates and aggregates out of the tutor file.

Suggested request to accompany the export

> Identify my weakest skills using the questions, marks lost and recorded errors. Compare earlier and later answers to the same question. Cite short phrases from the questions and flag conclusions based on limited evidence. Suggest three focused practice sessions. Do not infer specific mistakes from a score alone.

### 4. Package and verify on each platform

Use Electron Builder for an Arch Linux AppImage, macOS DMG and Windows installer. Document Arch FUSE requirements and test extracted launch where needed. Build on matching operating systems and document signing requirements for distribution. On each target, install, launch offline, import the same pack, practise all three types, restart, verify history, export and restore a backup. Record platform results separately before claiming support.

## Copyable prompt for a question-writing agent

Replace the bracketed inputs. The example is a proposed import contract. Once the schema exists, provide it and the current vocabulary to the agent alongside this prompt.

```text
Prepare [COUNT] A-level questions for [BOARD AND SPECIFICATION], [SUBJECT],
[MODULE / TOPICS], [TYPES AND MARK RANGE]. Use batch ID [UNIQUE BATCH ID].
Mode is [ai_generated or past_paper]. Inputs are [SOURCE MATERIAL OR NONE].
Use the provided schema and vocabulary when supplied. Store each module in
topics[].topic and the more specific topic in topics[].subtopic. Use the
subject name "Further Maths" for further mathematics.

Return one UTF-8 JSON object only, without Markdown fences or commentary.
Use this exact shape, replacing the example content and extending questions
to the requested count. Use a unique stable ID per item, beginning with the
batch ID. Start new items at revision 1.

{
  "schemaVersion": 1,
  "name": "Differentiating composite functions",
  "description": "Practise recognising the chain rule in powers of brackets.",
  "questions": [
    {
      "id": "chain-001",
      "revision": 1,
      "board": "Edexcel",
      "specification": "9MA0",
      "subject": "Mathematics",
      "topics": [
        {
          "topic": "Pure mathematics",
          "subtopic": "Differentiation"
        }
      ],
      "tags": [
        "Differentiation"
      ],
      "type": "mcq",
      "origin": "ai_generated",
      "source": null,
      "groupId": null,
      "partOrder": null,
      "marks": 1,
      "stem": "Which expression is the derivative of $y=(3x+1)^4$?",
      "media": [],
      "options": [
        "$4(3x+1)^3$",
        "$12(3x+1)^3$",
        "$12(3x+1)^4$",
        "$3(3x+1)^3$"
      ],
      "correctOption": "B",
      "answer": "$12(3x+1)^3$",
      "solution": "**1. Identify the two functions.** Write $u=3x+1$. The outer function is now $y=u^4$.\n\n**2. Differentiate both.** The power rule gives $dy/du=4u^3$. The inner derivative is $du/dx=3$.\n\n**3. Multiply using the chain rule.** $dy/dx=4u^3 \\times 3=12(3x+1)^3$. Choose **B**.\n\nA misses the factor 3. C keeps the power at 4. D omits the factor 4.",
      "recognition": [
        {
          "clue": "The derivative of $(3x+1)^4$",
          "action": "The whole bracket is raised to a power. There is a function of $x$ **inside** another function, so use the **chain rule**."
        },
        {
          "clue": "The outside power is 4",
          "action": "Apply the **power rule** to the whole bracket. Bring down the 4 and reduce the power by one to get $4(3x+1)^3$."
        },
        {
          "clue": "The inside is $3x+1$",
          "action": "The derivative of the inside is 3. The **chain rule** tells us to multiply by it, so $4 × 3 × (3x+1)^3=12(3x+1)^3$."
        }
      ],
      "marking": [
        {
          "criterion": "Select B.",
          "marks": 1
        }
      ],
      "glossary": {
        "inner derivative": "The rate of change of the expression inside the brackets. For 3x + 1 this is 3."
      }
    }
  ]
}

Rules:
- Give the bank a short descriptive name and a one-sentence description of
  what the learner will practise. Choose a distinct filename for each bank.
- For ai_generated, write original exam-style questions. Set source to null.
  The board indicates syllabus alignment. Never invent paper references.
- For past_paper, use only supplied authorised paper and mark scheme material.
  Preserve the actual wording, values, options and marks. Set source to an
  object with string keys year, session, paper, question and markSchemeRef.
  Identify the exact part and scheme page. Use the supplied mark scheme to
  check the expected answer, accepted methods and mark allocation.
  If essential evidence or assets are missing, ask for them before producing
  the pack. Never fill gaps with invented past-paper content.
- For both modes, solve each question independently. Write the worked
  solution or model answer and all recognition advice in your own words.
  Explain which clues point to the method, why it fits and how to apply it
  to this question. Do not copy or closely paraphrase published solutions,
  examiner commentary or revision guides.
- Use type mcq, written or calculation. For mcq use four distinct strings
  in options in A-D order, exactly one correctOption letter A-D, and give
  the correct text in answer. Explain why each distractor fails in solution.
  Otherwise use [] and null respectively. For written give a concise answer
  summary and a full-mark model response in solution. For calculation show
  formula choice, substitutions, working, rounding and units as applicable.
- Teach a learner who has forgotten the method. In solution, use numbered
  steps with short bold headings and blank lines. Show intermediate values
  and reasoning, including what each symbol means. End with the answer.
  For written work give an exam-ready model answer in connected sentences.
- In recognition, make a separate entry for every decision. Quote the exact
  wording, number, symbol or structure in clue. In action, explain what that
  clue means, name the **rule or method** in bold, say why it fits, and show
  the next step using the actual values. If two methods look plausible,
  name the feature that distinguishes them. For written questions, explain
  what the command word demands and which facts to connect for marks.
- Example of the level of detail wanted for (2x+2)^4: "The entire bracket is
  raised to the fourth power. That makes this a function inside a function,
  so use the **chain rule**. The **power rule** gives 4(2x+2)^3 for the
  outside. The derivative of 2x+2 is 2. Multiply by that inside derivative
  to get 4 × 2 × (2x+2)^3 = 8(2x+2)^3." Do not give the learner just a
  formula, a rule name, or a repeat of the final answer.
- In each glossary object, map technical terms as they appear in the text
  to short plain-language definitions. Include a small example if helpful.
  Use plain text and avoid giving away the answer in a definition.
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
