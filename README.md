# Past Paper Practice

An offline desktop question library for A-level revision. Ten AI-generated examples cover Physics, Mathematics, Further Maths, Chemistry and Biology. Bring your own authorised past papers through the importer.

[Library](docs/library.png) · [Progress](docs/progress.png) · [Settings](docs/settings.png) · [Timed session setup](docs/session.png) · [Question navigation](docs/navigation.png)

## Run from source

Install Node.js 24 with npm and use a desktop session. From the repository root run these commands.

```sh
npm ci
npm start
```

Installation needs network access to npm and GitHub's Electron releases. Revision works offline. SQLite lives in Electron's per-user data directory as `revision.sqlite`. No account, AI key or database service is needed.

If Electron reports an incomplete installation after npm skipped the binary download, run `node node_modules/electron/install.js` in the project folder and try `npm start` again.

## Study and review

Dark mode is the default. Use **Settings** to change themes. Turn off **Record progress** to review answers without entering marks or saving attempts. **Hide AI-generated questions** excludes them from practice, history views and tutor exports while preserving them in your database and full backups. All starter questions are AI-generated, so import past papers before enabling this if you want questions available. Definitions appear after you reveal an answer or submit a set. Hover over an underlined term or focus it with the keyboard.

- Open **Library** to browse or search. Combine board, subject, module, topic, type, origin, tag and mark filters. The default order shows unattempted questions first, then questions with missed marks, then full marks. Groups use your latest recorded attempt. The **Best** column keeps your highest score. Open **Module** or **Topic** to expand subject groups. Selected library filters stay open until cleared. Enter the same minimum and maximum for an exact mark count.
- Click a question directly or use **Start revision** to choose filters and set a question count or a time limit in minutes. Check the shuffled question list in the session summary. **Begin** uses that exact order. For sets of fewer than 20 questions, click a dot to jump to another question. The current number expands. For 20 or more, use the question selector. Draft answers stay in memory while moving between questions.
- Choose **After each question** to check as you go. At time expiry, finish marking the current question. Choose **At the end of the set** to keep solutions hidden during a timed session. Select MCQ options, or work on paper and click **Mark attempted**. **Finish set** lets you check your choices before submission. Submitting or reaching zero locks responses and starts review. Mark attempted questions individually. Blank questions are available for review without creating a score. Expand **How to recognise the method** for the reasoning behind each step.
- Confirm your marks and record mistakes. **Save & continue** adds an attempt. For individual questions **Save & return** restores your position in the library. Each completed question shows your best percentage as a mark fraction, even if the maximum changed between revisions. Leaving a session discards unsaved drafts.
- **Missed marks** lists questions in enabled banks where the latest score fell short. Review your previous answer and the worked solution, or retry the latest loaded revision. A full score moves it to **Mastered**. A later lower score puts it back in **To retry**.
- **Progress** shows all subjects or a selected subject. Time ranges use local calendar days. Last week includes today and the previous six days. Last month and Last year run from after the corresponding date through today. Custom includes both endpoints. Each line shows daily marks earned divided by available marks for that subject. The dashed line fits the combined daily percentages using least squares over calendar days with recorded attempts.
- Preview a compact tutor report for the selected subjects and dates. Each question appears once per revision with scores, selected MCQ answers, tagged errors and optional notes in attempt order. Responses written on paper are not captured. The report excludes timestamps and identifiers. Send it yourself with the [analysis prompt](IMPLEMENTATION_PLAN.md#3-record-progress-and-export-for-analysis).
- **Data & backup** saves a complete unencrypted JSON backup including private notes and diagrams. Restoring replaces the bank and history. Keep a separate copy before restoring or changing machines.

## Add questions with an agent

Give the agent the [copyable prompt](IMPLEMENTATION_PLAN.md#copyable-prompt-for-a-question-writing-agent), [schema](schema.json), [examples](starter.json) and [suggested topic vocabulary](vocabulary.json). Supply your paper and mark scheme for actual past-paper content. Check the agent's work manually. Validation catches structural mistakes and mark totals, but cannot verify academic correctness or provenance.

Use a standalone JSON file or a folder containing `questions.json` and `media/`. Images must have paths like `media/graph_1.png` with letters, digits, underscores or hyphens in the filename and lowercase png, jpg or jpeg extensions. Use plain text, Markdown and dollar-delimited maths. Use stable question IDs containing letters, digits, underscores or hyphens. Increase the revision when correcting content. In the JSON format, `topics[].topic` maps to **Module** and `topics[].subtopic` to **Topic** for compatibility with existing banks. Use `Further Maths` as the subject for further mathematics. New topics are accepted automatically.

```sh
npm run validate -- path/to/questions.json
```

Include optional top-level `name` and `description` strings. Each question can include a `glossary` object such as `{"antiderivative":"A function whose derivative gives the starting function."}`. The app matches terms in prose without changing mathematical notation.

**Data & backup** lists the starter bank and imported files. Switch a bank off to hide its questions without losing attempts. The newest enabled version of each question wins. Reimporting the same filename with the same question IDs updates that entry. Earlier imports without saved filenames share an **Earlier imports** entry.

Choose **Import questions**, select the file or folder, expand entries to review their answers and confirm. Matching IDs and revisions with identical data are ignored. Imports are atomic. Each attempt remains linked to the revision originally answered.

## Test and package

- `npm test` runs validation, SQLite, persistence and backup tests.
- `npm run smoke` builds the renderer and exercises Electron in a temporary profile. The test substitutes a temporary save path for the native dialog.
- `npm run package -- --publish never` builds for the host OS under `release/`. Use Arch Linux with FUSE 2 for AppImage, macOS for DMG and Windows for NSIS. For Linux without FUSE, run the executable AppImage with `--appimage-extract`, then launch `./squashfs-root/AppRun`.
- The manual **Desktop checks** GitHub Actions workflow builds unsigned test artifacts. Linux CI uses Ubuntu. Verify installation and launch on Arch separately. Public releases should use Apple Developer ID signing and notarization on macOS and Authenticode signing on Windows.

The app reads the current bank and history into memory. Large image-heavy collections may need smaller media files. Backups and analytics exports have different formats. Only full backups can be restored.
