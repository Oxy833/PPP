import { useState, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import Markdown from "react-markdown";
import math from "remark-math";
import katex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  LibraryBig,
  ChartNoAxesCombined,
  ArrowLeft,
  Shuffle,
  Upload,
  Search,
  ChevronRight,
  ChevronDown,
  Database,
  Atom,
  Leaf,
  FlaskConical,
  Radical,
  BookOpen,
  Layers,
  Download,
  Check,
  SlidersHorizontal,
  HardDrive,
} from "lucide-react";
import "./style.css";

type Q = {
  id: string;
  revision: number;
  board: string;
  specification: string;
  subject: string;
  topics: { topic: string; subtopic: string }[];
  tags: string[];
  type: string;
  origin: string;
  marks: number;
  stem: string;
  source: Record<string, string> | null;
  options: string[];
  correctOption: string | null;
  answer: string;
  solution: string;
  recognition: { clue: string; action: string }[];
  marking: { criterion: string; marks: number }[];
  images: string[];
  media: { alt: string }[];
};
type Attempt = {
  uid: string;
  session: string;
  date: string;
  id: string;
  revision: number;
  choice: string | null;
  score: number;
  errors: string[];
  note: string;
};
type Bank = { questions: Q[]; attempts: Attempt[] };
type Review = { q: Q; status: string; duplicate: boolean }[];
type Payload = { pack: unknown; files: Record<string, string> };
declare global {
  interface Window {
    saveJSON: (name: string, data: unknown) => Promise<boolean>;
    bank(op: "preview", data: Payload): Promise<Review>;
    bank(
      op: "read" | "restore" | "import" | "save",
      data?: unknown,
    ): Promise<Bank>;
  }
}
const types: Record<string, string> = {
  mcq: "MCQ",
  written: "Written",
  calculation: "Calculation",
};
const origin = (q: Q) =>
  q.origin === "past_paper" ? "Past paper" : "AI-generated";
const toggle = (xs: string[], x: string) =>
  xs.includes(x) ? xs.filter((v) => v !== x) : [...xs, x];
const unique = (xs: string[]) => [...new Set(xs)].sort();
async function download(data: unknown, name: string) {
  try {
    await window.saveJSON(name, data);
  } catch (e) {
    window.alert("Could not save file. " + String(e));
  }
}
function Text({ children }: { children: string }) {
  return (
    <Markdown
      remarkPlugins={[math]}
      rehypePlugins={[[katex, { trust: false, maxSize: 15 }]]}
      skipHtml
      disallowedElements={["img", "a"]}
      unwrapDisallowed
    >
      {children}
    </Markdown>
  );
}
function Subject({ q }: { q: Q }) {
  const Icon =
    (
      {
        Physics: Atom,
        Biology: Leaf,
        Chemistry: FlaskConical,
        Mathematics: Radical,
      } as Record<string, typeof Atom>
    )[q.subject] || BookOpen;
  return (
    <span className={"badge " + q.subject.split(" ")[0]}>
      <Icon size={15} />
      {q.subject}
    </span>
  );
}
function Stem({ q }: { q: Q }) {
  return (
    <>
      <div className="line">
        <Subject q={q} />
        {q.board} {q.specification} · {types[q.type]} · {origin(q)}
        <b className="push">
          {q.marks} {q.marks === 1 ? "mark" : "marks"}
        </b>
      </div>
      <small>
        {q.topics.map((t) => t.topic + " / " + t.subtopic).join(" · ")}{" "}
        {q.source && " · " + Object.values(q.source).join(" / ")}
      </small>
      <div className="stem">
        <Text>{q.stem}</Text>
      </div>
      {q.images.map((src, i) => (
        <img key={i} src={src} alt={q.media[i].alt} />
      ))}
    </>
  );
}
function Solution({ q }: { q: Q }) {
  return (
    <div className="solution">
      <strong>Answer {q.correctOption}</strong>
      <Text>{q.answer}</Text>
      <details open>
        <summary>
          {q.type === "written" ? "Model answer" : "Worked solution"}
        </summary>
        <Text>{q.solution}</Text>
      </details>
      <details>
        <summary>How to recognise the method</summary>
        {q.recognition.map((r, i) => (
          <div key={i}>
            <strong>
              <Text>{r.clue}</Text>
            </strong>
            <Text>{r.action}</Text>
          </div>
        ))}
      </details>
      <details open>
        <summary>Mark scheme</summary>
        {q.marking.map((m, i) => (
          <div className="line" key={i}>
            <Text>{m.criterion}</Text>
            <b className="push">+{m.marks}</b>
          </div>
        ))}
      </details>
    </div>
  );
}
function Practice({
  q,
  finish,
}: {
  q: Q;
  finish: (a?: Partial<Attempt>) => Promise<void>;
}) {
  const [choice, pick] = useState<string | null>(null),
    [open, reveal] = useState(false),
    [score, mark] = useState(""),
    [errors, setErrors] = useState<string[]>([]),
    [note, write] = useState(""),
    [busy, setBusy] = useState(false);
  const valid =
    score !== "" &&
    Number.isInteger(+score) &&
    +score >= 0 &&
    +score <= q.marks;
  return (
    <article>
      <Stem q={q} />
      {q.options.map((o, i) => {
        const k = "ABCD"[i];
        return (
          <button
            key={k}
            className={
              "option " +
              (open && q.correctOption === k
                ? "right"
                : choice === k
                  ? "selected"
                  : "")
            }
            disabled={open}
            aria-pressed={choice === k}
            onClick={() => pick(k)}
          >
            <b>{k}</b>
            <Text>{o}</Text>
            {choice === k && <Check />}
          </button>
        );
      })}
      {!open ? (
        <footer>
          <button onClick={() => finish()}>Skip</button>
          <button
            className="primary"
            disabled={!!q.options.length && !choice}
            onClick={() => {
              if (choice)
                mark(choice === q.correctOption ? String(q.marks) : "0");
              reveal(true);
            }}
          >
            {choice ? "Check answer" : "Reveal answer"}
          </button>
        </footer>
      ) : (
        <>
          {choice && (
            <h3>
              {choice === q.correctOption
                ? "Correct"
                : "Your answer was " + choice}
            </h3>
          )}
          <Solution q={q} />
          <h3>How did you do?</h3>
          <label>
            Marks earned{" "}
            <input
              type="number"
              min={0}
              max={q.marks}
              value={score}
              onChange={(e) => mark(e.target.value)}
            />{" "}
            / {q.marks}
          </label>
          {valid && +score < q.marks && (
            <>
              <p>What went wrong? Select all that apply.</p>
              <div className="line">
                {[
                  "Arithmetic",
                  "Method",
                  "Misread question",
                  "Knowledge gap",
                  "Units",
                  "Rounding",
                  "Time pressure",
                  "Unsure",
                  "Other",
                ].map((x) => (
                  <button
                    key={x}
                    aria-pressed={errors.includes(x)}
                    className={errors.includes(x) ? "selected" : ""}
                    onClick={() => setErrors(toggle(errors, x))}
                  >
                    {x}
                  </button>
                ))}
              </div>
            </>
          )}
          <textarea
            placeholder="Optional note for your next attempt"
            value={note}
            onChange={(e) => write(e.target.value)}
          />
          <footer>
            <button disabled={busy} onClick={() => finish()}>
              Skip without saving
            </button>
            <button
              className="primary"
              disabled={!valid || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await finish({
                    score: +score,
                    choice,
                    errors: +score === q.marks ? [] : errors,
                    note,
                  });
                } finally {
                  setBusy(false);
                }
              }}
            >
              Save & continue <ChevronRight />
            </button>
          </footer>
        </>
      )}
    </article>
  );
}
function Progress({ bank }: { bank: Bank }) {
  const [from, start] = useState(""),
    [to, end] = useState(""),
    [subject, choose] = useState(""),
    [notes, include] = useState(false),
    [text, show] = useState(false);
  const refs = new Map(bank.questions.map((q) => [q.id + "@" + q.revision, q]));
  const questions: Record<string, unknown> = {},
    topics: Record<string, number[]> = Object.create(null),
    errors: Record<string, number> = Object.create(null);
  let earned = 0,
    possible = 0;
  const counts = new Map<string, number>();
  const notesById = new Map(bank.attempts.map((a) => [a.uid, a.note]));
  const attempts = bank.attempts.flatMap((a) => {
    const key = a.id + "@" + a.revision,
      q = refs.get(key)!,
      day = a.date.slice(0, 10);
    const number = (counts.get(a.id) || 0) + 1;
    counts.set(a.id, number);
    if ((subject && q.subject !== subject) || day < from || (to && day > to))
      return [];
    questions[key] = {
      board: q.board,
      specification: q.specification,
      subject: q.subject,
      topics: q.topics,
      tags: q.tags,
      origin: q.origin,
      type: q.type,
      ...(text ? { stem: q.stem, options: q.options } : {}),
    };
    earned += a.score;
    possible += q.marks;
    for (const t of unique(q.topics.map((t) => q.subject + " / " + t.topic))) {
      const pair = (topics[t] ??= [0, 0]);
      pair[0] += a.score;
      pair[1] += q.marks;
    }
    for (const e of a.errors) errors[e] = (errors[e] || 0) + 1;
    const { note, ...rest } = a;
    return [
      {
        ...rest,
        questionKey: key,
        attemptNumber: number,
        available: q.marks,
        ...(notes ? { note } : {}),
      },
    ];
  });
  const report = {
    schemaVersion: 1,
    earned,
    possible,
    topicScoresEarnedAndPossible: topics,
    errors,
    questions,
    attempts,
  };
  return (
    <>
      <h1>Progress</h1>
      <article>
        <div className="line">
          <select aria-label="Subject" onChange={(e) => choose(e.target.value)}>
            <option value="">All subjects</option>
            {unique(bank.questions.map((q) => q.subject)).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <label>
            From <input type="date" onChange={(e) => start(e.target.value)} />
          </label>
          <label>
            To <input type="date" onChange={(e) => end(e.target.value)} />
          </label>{" "}
          UTC
        </div>
        <h2>
          {earned} / {possible} marks · {attempts.length} attempts
        </h2>
        {Object.entries(topics).map(([t, [v, m]]) => (
          <div key={t} className="line stat">
            {t}
            <progress className="push" value={v} max={m} />
            {v}/{m}
          </div>
        ))}
        {Object.entries(errors).map(([e, n]) => (
          <span className="badge" key={e}>
            {e} × {n}
          </span>
        ))}
        <h3>Share with an AI tutor</h3>
        <p>Export a JSON report to send yourself. Nothing is uploaded.</p>
        <div className="line">
          <label>
            <input
              type="checkbox"
              onChange={(e) => include(e.target.checked)}
            />{" "}
            Include notes
          </label>
          <label>
            <input type="checkbox" onChange={(e) => show(e.target.checked)} />{" "}
            Include questions
          </label>
          <button
            className="primary push"
            disabled={!attempts.length}
            onClick={() => download(report, "revision-report")}
          >
            <Download />
            Export JSON
          </button>
        </div>
        <details>
          <summary>Preview report</summary>
          <pre>{JSON.stringify(report, null, 2)}</pre>
        </details>
      </article>
      <h2>Attempt history</h2>
      {attempts.reverse().map((a) => (
        <article key={a.uid}>
          <b>
            {a.date.slice(0, 10)} · Attempt {a.attemptNumber} · {a.score}/
            {a.available}
          </b>
          <Text>{refs.get(a.questionKey)!.stem}</Text>
          {a.errors.join(", ")} {notesById.get(a.uid)}
        </article>
      ))}
    </>
  );
}
function App() {
  const [bank, setBank] = useState<Bank>({ questions: [], attempts: [] }),
    [view, go] = useState("Library"),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const [filter, update] = useState<Record<string, string[]>>({}),
    [query, search] = useState(""),
    [lo, min] = useState(""),
    [hi, max] = useState(""),
    [page, paginate] = useState(0);
  const [queue, setQueue] = useState<Q[]>([]),
    [index, step] = useState(0),
    [session, setSession] = useState("");
  const [preview, setPreview] = useState<Review>([]),
    [payload, setPack] = useState<Payload>();
  const [backup, restore] = useState<Bank>();
  useEffect(() => {
    window
      .bank("read")
      .then(setBank)
      .catch((e) => fail(String(e)));
  }, []);
  useEffect(() => {
    function closeFilters(e: MouseEvent) {
      for (const el of document.querySelectorAll<HTMLDetailsElement>(
        ".filters details[open]",
      )) {
        if (!el.contains(e.target as Node)) el.open = false;
      }
    }
    document.addEventListener("pointerdown", closeFilters);
    return () => document.removeEventListener("pointerdown", closeFilters);
  }, []);
  const latest = new Map<string, Q>();
  for (const q of bank.questions)
    if ((latest.get(q.id)?.revision || 0) < q.revision) latest.set(q.id, q);
  const all = [...latest.values()];
  const accepts = (name: string, x: string) =>
    !filter[name]?.length || filter[name].includes(x);
  const fields: Record<string, (q: Q) => string[]> = {
    Subject: (q) => [q.subject],
    Board: (q) => [q.board],
    Topic: (q) => q.topics.map((t) => t.topic),
    Subtopic: (q) =>
      q.topics.filter((t) => accepts("Topic", t.topic)).map((t) => t.subtopic),
    Type: (q) => [types[q.type]],
    Origin: (q) => [origin(q)],
    Tags: (q) => q.tags,
  };
  const matches = all.filter(
    (q) =>
      q.stem.toLowerCase().includes(query.trim().toLowerCase()) &&
      q.marks >= +lo &&
      (!hi || q.marks <= +hi) &&
      Object.entries(fields).every(
        ([name, get]) =>
          !filter[name]?.length || get(q).some((x) => accepts(name, x)),
      ),
  );
  function reset() {
    update({});
    search("");
    min("");
    max("");
    paginate(0);
  }
  function navigate(v: string) {
    go(v);
    fail("");
    notify("");
    window.scrollTo(0, 0);
  }
  function begin(single?: Q) {
    const qs = single ? [single] : [...matches];
    for (let i = qs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [qs[i], qs[j]] = [qs[j], qs[i]];
    }
    setQueue(qs);
    step(0);
    setSession(crypto.randomUUID());
    navigate("Practice");
  }
  const q = queue[index];
  async function finish(a?: Partial<Attempt>) {
    try {
      if (a)
        setBank(
          await window.bank("save", {
            ...a,
            uid: crypto.randomUUID(),
            session,
            id: q.id,
            revision: q.revision,
            date: new Date().toISOString(),
          }),
        );
      step(index + 1);
      window.scrollTo(0, 0);
    } catch (e) {
      fail(String(e));
    }
  }
  async function load(files: File[], isBackup = false) {
    try {
      fail("");
      notify("");
      setPreview([]);
      restore(undefined);
      const file =
        files.length === 1
          ? files[0]
          : files.find(
              (f) =>
                f.webkitRelativePath.split("/").length === 2 &&
                f.name === "questions.json",
            );
      if (!file) throw Error("Choose a folder containing questions.json");
      const pack = JSON.parse(await file.text());
      if (isBackup) {
        if (
          pack?.format !== "papertrail-1" ||
          !Array.isArray(pack.questions) ||
          !Array.isArray(pack.attempts)
        )
          throw Error("Invalid Papertrail backup");
        restore(pack);
        return;
      }
      const data: Payload = { pack, files: {} };
      for (const f of files) {
        const path = f.webkitRelativePath.split("/").slice(1).join("/");
        if (/^media\/[\w-]+\.(png|jpe?g)$/.test(path))
          data.files[path] = await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result));
            r.onerror = reject;
            r.readAsDataURL(f);
          });
      }
      setPreview(await window.bank("preview", data));
      setPack(data);
    } catch (e) {
      fail(String(e));
    }
  }
  async function commit() {
    try {
      setBank(
        await window.bank(backup ? "restore" : "import", backup || payload),
      );
      setPreview([]);
      restore(undefined);
      reset();
      navigate("Library");
      notify(backup ? "Backup restored" : "Question pack imported");
    } catch (e) {
      fail(String(e));
    }
  }
  function picker(label: string, folder = false, isBackup = false) {
    return (
      <label className="button">
        <Upload />
        {label}
        <input
          className="hidden"
          type="file"
          ref={(el) => {
            if (folder) el?.setAttribute("webkitdirectory", "");
          }}
          accept={folder ? undefined : ".json"}
          onChange={(e) => {
            if (e.target.files?.length) load([...e.target.files], isBackup);
            e.target.value = "";
          }}
        />
      </label>
    );
  }
  const nav = [
    ["Library", LibraryBig],
    ["Progress", ChartNoAxesCombined],
    ["Data & backup", Database],
  ] as const;
  const attempted = new Set(bank.attempts.map((a) => a.id));
  const active = Object.values(filter).flat().length || query || lo || hi;
  return (
    <>
      <aside>
        <div className="brand">
          <Layers />
          Papertrail
        </div>
        <small>WORKSPACE</small>
        {nav.map(([v, I]) => (
          <button
            key={v}
            className={
              view === v || (v === "Library" && view === "Practice")
                ? "current"
                : ""
            }
            onClick={() => navigate(v)}
          >
            <I />
            {v}
          </button>
        ))}
        <div className="local">
          <HardDrive /> Stored locally
        </div>
      </aside>
      <main>
        <div className="wrap">
          {error && (
            <div role="alert">
              {error}
              <button onClick={() => fail("")}>Dismiss</button>
            </div>
          )}
          {notice && <p className="selected">{notice}</p>}
          {view === "Library" && (
            <>
              <header>
                <div>
                  <small>A-LEVEL REVISION</small>
                  <h1>Question library</h1>
                </div>
                <button onClick={() => navigate("Data & backup")}>
                  <Upload />
                  Import questions
                </button>
              </header>
              <div className="hero">
                <div>
                  <h2>Ready to practise?</h2>
                  <p>
                    Shuffle {matches.length}{" "}
                    {matches.length === 1 ? "question" : "questions"} from your
                    selection.
                  </p>
                  <button
                    className="primary"
                    disabled={!matches.length}
                    onClick={() => begin()}
                  >
                    <Shuffle />
                    Start practice
                  </button>
                </div>
                <img src="./study.svg" alt="" />
              </div>
              <div className="search">
                <Search />
                <input
                  aria-label="Search questions"
                  placeholder="Search questions…"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                    paginate(0);
                  }}
                />
              </div>
              <div className="line filters">
                <SlidersHorizontal />
                {[...Object.keys(fields), "Marks"].map((name) => {
                  const values =
                    name === "Marks"
                      ? []
                      : unique(
                          all
                            .filter(
                              (q) =>
                                !["Topic", "Subtopic"].includes(name) ||
                                accepts("Subject", q.subject),
                            )
                            .flatMap(fields[name]),
                        );
                  return (
                    <details
                      key={name}
                      name="filters"
                      onKeyDown={(e) => {
                        if (e.key === "Escape") e.currentTarget.open = false;
                      }}
                    >
                      <summary
                        className={
                          filter[name]?.length ||
                          (name === "Marks" && (lo || hi))
                            ? "selected"
                            : ""
                        }
                      >
                        {name} {filter[name]?.length || ""}
                        <ChevronDown size={14} />
                      </summary>
                      <section>
                        {name === "Marks" ? (
                          <div className="line">
                            <input
                              aria-label="Minimum marks"
                              placeholder="Min"
                              type="number"
                              min={1}
                              value={lo}
                              onChange={(e) => {
                                min(e.target.value);
                                paginate(0);
                              }}
                            />
                            –
                            <input
                              aria-label="Maximum marks"
                              placeholder="Max"
                              type="number"
                              min={1}
                              value={hi}
                              onChange={(e) => {
                                max(e.target.value);
                                paginate(0);
                              }}
                            />
                          </div>
                        ) : (
                          values.map((v) => (
                            <label key={v}>
                              <input
                                type="checkbox"
                                checked={!!filter[name]?.includes(v)}
                                onChange={() => {
                                  update({
                                    ...filter,
                                    ...(name === "Subject"
                                      ? { Topic: [], Subtopic: [] }
                                      : name === "Topic"
                                        ? { Subtopic: [] }
                                        : {}),
                                    [name]: toggle(filter[name] || [], v),
                                  });
                                  paginate(0);
                                }}
                              />
                              {v}
                            </label>
                          ))
                        )}
                        <button
                          onClick={(e) => {
                            e.currentTarget.closest("details")!.open = false;
                          }}
                        >
                          Done
                        </button>
                      </section>
                    </details>
                  );
                })}
                {!!active && (
                  <button className="plain" onClick={reset}>
                    Clear all
                  </button>
                )}
              </div>
              <header>
                <h3>
                  {matches.length}{" "}
                  {matches.length === 1 ? "question" : "questions"}
                </h3>
                <small>
                  {matches.filter((q) => attempted.has(q.id)).length} attempted
                </small>
              </header>
              {!matches.length && (
                <article>
                  No questions match.{" "}
                  <button onClick={reset}>Reset filters</button>
                </article>
              )}
              {matches.slice(page * 10, page * 10 + 10).map((q) => (
                <button className="card" key={q.id} onClick={() => begin(q)}>
                  <div>
                    <div className="line">
                      <Subject q={q} />
                      <small>
                        {q.board} · {q.topics[0].topic} · {q.topics[0].subtopic}
                      </small>
                    </div>
                    <div className="excerpt">
                      <Text>{q.stem}</Text>
                    </div>
                    <small>
                      {types[q.type]} &nbsp; · &nbsp; {origin(q)}
                    </small>
                  </div>
                  <b className="push">
                    {q.marks} {q.marks === 1 ? "mark" : "marks"}
                  </b>
                  <ChevronRight />
                </button>
              ))}
              {matches.length > 10 && (
                <footer>
                  <button disabled={!page} onClick={() => paginate(page - 1)}>
                    Previous
                  </button>
                  {page + 1} / {Math.ceil(matches.length / 10)}
                  <button
                    disabled={(page + 1) * 10 >= matches.length}
                    onClick={() => paginate(page + 1)}
                  >
                    Next
                  </button>
                </footer>
              )}
            </>
          )}
          {view === "Practice" && (
            <>
              <header>
                <button onClick={() => navigate("Library")}>
                  <ArrowLeft />
                  Library
                </button>
                {q && (
                  <b>
                    Question {index + 1} of {queue.length}
                  </b>
                )}
              </header>
              {q ? (
                <Practice key={q.id} q={q} finish={finish} />
              ) : (
                <article>
                  <h2>Session complete</h2>
                  <p>
                    {bank.attempts.filter((a) => a.session === session).length}{" "}
                    of {queue.length} attempts saved
                  </p>
                  <div className="line">
                    <button
                      className="primary"
                      onClick={() => navigate("Progress")}
                    >
                      Review progress
                    </button>
                    <button onClick={() => begin()}>Reshuffle selection</button>
                  </div>
                </article>
              )}
            </>
          )}
          {view === "Progress" && <Progress bank={bank} />}
          {view === "Data & backup" && (
            <>
              <h1>Data & backup</h1>
              <article>
                <h2>Import questions</h2>
                <p>
                  Choose a JSON pack or a folder with questions.json and a media
                  folder. Check the sources and solutions before importing.
                </p>
                <div className="line">
                  {picker("Choose JSON")}
                  {picker("Choose folder", true)}
                </div>
                {!!preview.length && (
                  <>
                    <h3>{preview.length} questions reviewed for structure</h3>
                    {preview.map(({ q, status, duplicate }) => (
                      <details key={q.id}>
                        <summary>
                          {status} · {q.id}{" "}
                          {duplicate && " · Possible duplicate"}
                        </summary>
                        <Stem q={q} />
                        {q.options.map((o, i) => (
                          <Text key={i}>{"ABCD"[i] + ". " + o}</Text>
                        ))}
                        <Solution q={q} />
                      </details>
                    ))}
                    <button className="primary" onClick={commit}>
                      Confirm import
                    </button>
                  </>
                )}
              </article>
              <article>
                <h2>Local backup</h2>
                <p>
                  Includes all revisions, diagrams, attempts and private notes.
                  Keep this file safe.
                </p>
                <div className="line">
                  <button
                    onClick={() =>
                      download(
                        { format: "papertrail-1", ...bank },
                        "papertrail-backup",
                      )
                    }
                  >
                    <Download />
                    Save backup
                  </button>
                  {picker("Restore backup", false, true)}
                </div>
                {backup && (
                  <>
                    <p>
                      Replace all current data with {backup.questions.length}{" "}
                      question revisions and {backup.attempts.length} attempts?
                      Save a backup first.
                    </p>
                    <button onClick={commit}>Replace all data</button>
                  </>
                )}
              </article>
            </>
          )}
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
