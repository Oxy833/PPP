# Papertrail

An offline desktop question library for A-level revision. Eight AI-generated examples cover Physics, Mathematics, Chemistry and Biology. Bring your own authorised past papers through the importer.

## Run from source

Install Node.js 24 with npm and use a desktop session. From the repository root run these commands.

```sh
npm ci
npm start
```

Installation needs network access to npm and GitHub's Electron releases. Revision works offline. SQLite lives in Electron's per-user data directory as `revision.sqlite`. No account, AI key or database service is needed.

If Electron reports an incomplete installation after npm skipped the binary download, run `node node_modules/electron/install.js` in the project folder and try `npm start` again.

## Study and review

Dark mode is the default. The sidebar theme button switches between dark and light and remembers the choice. Hover over or focus an underlined term to see a definition.

- Open **Library** to browse or search. Combine board, subject, topic, subtopic, type, origin, tag and mark filters. Enter the same minimum and maximum for an exact mark count.
- Click a question directly or use **Start revision** to choose filters and set a question count or a time limit in minutes. Click **Begin** to shuffle. A session ends after one pass or when the time runs out. You can still mark the last question. Choose an MCQ answer or work on paper and reveal the solution. Expand **How to recognise the method** for the reasoning behind each step.
- Confirm your marks and record mistakes. **Save & continue** adds an attempt. For individual questions **Save & return** restores your position in the library. Each completed question shows your best percentage as a mark fraction, even if the maximum changed between revisions. Skipping or leaving discards the current unsaved answer.
- In **Progress**, filter by UTC dates and subject. Preview and export a JSON report. The two numbers per topic are marks earned and available. A cross-topic question contributes to each relevant topic but only once to the overall score. Retry numbers include earlier attempts outside the selected dates. Send the file yourself using the analysis prompt in [the plan](IMPLEMENTATION_PLAN.md#3-record-progress-and-export-for-analysis).
- **Data & backup** saves a complete unencrypted JSON backup including private notes and diagrams. Restoring replaces the bank and history. Keep a separate copy before restoring or changing machines.

## Add questions with an agent

Give the agent the [copyable prompt](IMPLEMENTATION_PLAN.md#copyable-prompt-for-a-question-writing-agent), [schema](schema.json), [examples](starter.json) and [suggested topic vocabulary](vocabulary.json). Supply your paper and mark scheme for actual past-paper content. Check the agent's work manually. Validation catches structural mistakes and mark totals, but cannot verify academic correctness or provenance.

Use a standalone JSON file or a folder containing `questions.json` and `media/`. Images must have paths like `media/graph_1.png` with letters, digits, underscores or hyphens in the filename and lowercase png, jpg or jpeg extensions. Use plain text, Markdown and dollar-delimited maths. Use stable question IDs containing letters, digits, underscores or hyphens. Increase the revision when correcting content. New topics are accepted automatically.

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
