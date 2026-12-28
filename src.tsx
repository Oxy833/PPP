import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
} from "react";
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
  Play,
  Sun,
  Moon,
  Timer,
} from "lucide-react";
import "./style.css";
import { Glossary, Term, useTerms } from "./glossary";

type Q = {
  glossary?: Record<string, string>;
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
type Pack = {
  key: string;
  filename: string;
  name: string;
  description: string;
  refs: string[];
  enabled: boolean;
};
type Bank = { packs: Pack[]; questions: Q[]; attempts: Attempt[] };
type Review = { q: Q; status: string; duplicate: boolean }[];
type Payload = {
  filename: string;
  name: string;
  description: string;
  pack: unknown;
  files: Record<string, string>;
};
declare global {
  interface Window {
    saveJSON: (name: string, data: unknown) => Promise<boolean>;
    bank(op: "preview", data: Payload): Promise<Review>;
    bank(
      op: "toggle" | "read" | "restore" | "import" | "save",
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
      components={{ abbr: Term }}
      rehypePlugins={[useTerms(), [katex, { trust: false, maxSize: 15 }]]}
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
      <details open>
        <summary>Mark scheme</summary>
        {q.marking.map((m, i) => (
          <div className="line" key={i}>
            <Text>{m.criterion}</Text>
            <b className="push">+{m.marks}</b>
          </div>
        ))}
      </details>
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
    </div>
  );
}
function Countdown({
  deadline,
  expire,
}: {
  deadline: number;
  expire: () => void;
}) {
  const [seconds, set] = useState(
    Math.max(0, Math.ceil((deadline - Date.now()) / 1000)),
  );
  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      set(left);
      if (!left) {
        clearInterval(timer);
        expire();
      }
    };
    const timer = setInterval(tick, 250);
    tick();
    return () => clearInterval(timer);
  }, [deadline, expire]);
  return (
    <b role="timer" className="line">
      <Timer size={18} />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </b>
  );
}
function Practice({
  single,
  expired,
  q,
  finish,
}: {
  q: Q;
  single: boolean;
  expired: boolean;
  finish: (a?: Partial<Attempt>) => Promise<void>;
}) {
  const [choice, pick] = useState<string | null>(null),
    [open, reveal] = useState(false),
    [score, mark] = useState(""),
    [errors, setErrors] = useState<string[]>([]),
    [note, write] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (expired && !open && choice) {
      mark(choice === q.correctOption ? String(q.marks) : "0");
      reveal(true);
    }
  }, [expired, open, choice, q]);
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
            disabled={open || expired}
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
              {single
                ? "Save & return"
                : expired
                  ? "Save & finish"
                  : "Save & continue"}{" "}
              <ChevronRight />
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
  const days = new Map<string, number[]>();
  for (const a of attempts) {
    const day = a.date.slice(0, 10),
      pair = days.get(day) ?? [0, 0];
    pair[0] += a.score;
    pair[1] += a.available;
    days.set(day, pair);
  }
  const recent = [...days].sort(([a], [b]) => a.localeCompare(b)).slice(-10);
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
      </article>
      <div className="metrics">
        {[
          [
            possible ? Math.round((100 * earned) / possible) + "%" : "—",
            "Score",
          ],
          [earned + " / " + possible, "Marks earned"],
          [attempts.length, "Attempts"],
          [days.size, "Study days"],
        ].map(([v, k]) => (
          <article key={k}>
            <small>{k}</small>
            <h2>{v}</h2>
          </article>
        ))}
      </div>
      {!possible ? (
        <article>
          No attempts in this selection. Save a score to see your progress here.
        </article>
      ) : (
        <>
          <article>
            <header>
              <h3>Daily scores</h3>
              <small>
                Last {recent.length} study{" "}
                {recent.length === 1 ? "day" : "days"} · UTC
              </small>
            </header>
            <div className="bars">
              {recent.map(([day, [v, m]]) => (
                <div key={day} title={day + " · " + v + "/" + m + " marks"}>
                  <b>{Math.round((100 * v) / m)}%</b>
                  <div>
                    <i style={{ height: (100 * v) / m + "%" }} />
                  </div>
                  <small>{day.slice(5)}</small>
                </div>
              ))}
            </div>
          </article>
          <div className="graphs">
            <article>
              <h3>Scores by topic</h3>
              {Object.entries(topics).map(([t, [v, m]]) => (
                <div className="stat" key={t}>
                  <div className="line">
                    {t}
                    <b className="push">
                      {v}/{m}
                    </b>
                  </div>
                  <progress aria-label={t} value={v} max={m} />
                </div>
              ))}
            </article>
            <article>
              <h3>Most frequent mistakes</h3>
              {!Object.keys(errors).length && <p>No errors tagged.</p>}
              {Object.entries(errors)
                .sort((a, b) => b[1] - a[1])
                .map(([e, n]) => (
                  <div className="stat" key={e}>
                    <div className="line">
                      {e}
                      <b className="push">
                        {n} of {attempts.length}
                      </b>
                    </div>
                    <progress aria-label={e} value={n} max={attempts.length} />
                  </div>
                ))}
            </article>
          </div>
        </>
      )}
      <article>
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
          <Glossary.Provider value={refs.get(a.questionKey)!.glossary || {}}>
            <Text>{refs.get(a.questionKey)!.stem}</Text>
          </Glossary.Provider>
          {a.errors.join(", ")} {notesById.get(a.uid)}
        </article>
      ))}
    </>
  );
}
function App() {
  const [bank, setBank] = useState<Bank>({
      questions: [],
      attempts: [],
      packs: [],
    }),
    [view, go] = useState("Library"),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const [light, setLight] = useState(localStorage.theme === "light");
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = localStorage.theme = light
      ? "light"
      : "dark";
  }, [light]);
  const [mode, setMode] = useState("Questions"),
    [amount, setAmount] = useState(""),
    [minutes, setMinutes] = useState("15");
  const [single, setSingle] = useState(false),
    [deadline, setDeadline] = useState(0),
    [expired, setExpired] = useState(false);
  const expire = useCallback(() => setExpired(true), []);
  const returnTo = useRef<{ top: number; id: string } | null>(null);
  useLayoutEffect(() => {
    if (view === "Library" && returnTo.current) {
      const { top, id } = returnTo.current;
      document.getElementById("card-" + id)?.focus({ preventScroll: true });
      window.scrollTo(0, top);
      returnTo.current = null;
    }
  }, [view]);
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
  const enabled = new Set(bank.packs.flatMap((p) => (p.enabled ? p.refs : [])));
  const latest = new Map<string, Q>();
  for (const q of bank.questions)
    if (
      enabled.has(q.id + "@" + q.revision) &&
      (latest.get(q.id)?.revision || 0) < q.revision
    )
      latest.set(q.id, q);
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
    if (v !== "Library" && v !== "Practice") returnTo.current = null;
    go(v);
    fail("");
    notify("");
    window.scrollTo(0, 0);
  }
  const byTime = mode === "Time";
  const count = amount === "" ? matches.length : Number(amount);
  const canBegin =
    matches.length > 0 &&
    (byTime
      ? Number.isInteger(+minutes) && +minutes > 0 && +minutes <= 1440
      : Number.isInteger(count) && count > 0 && count <= matches.length);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  function begin(single?: Q) {
    if (!single && !canBegin) return;
    setSingle(!!single);
    setExpired(false);
    setDeadline(!single && byTime ? Date.now() + Number(minutes) * 60000 : 0);
    returnTo.current = single ? { id: single.id, top: window.scrollY } : null;
    const qs = single ? [single] : [...matches];
    for (let i = qs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [qs[i], qs[j]] = [qs[j], qs[i]];
    }
    setQueue(single || byTime ? qs : qs.slice(0, count));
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
      if (single) {
        navigate("Library");
        return;
      }
      if (deadline && Date.now() >= deadline) {
        setExpired(true);
        step(queue.length);
      } else step(index + 1);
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
      const filename = file.webkitRelativePath || file.name;
      const data: Payload = {
        pack,
        filename,
        name: pack.name ?? filename.replace(/\.json$/i, ""),
        description: pack.description ?? "Imported from " + filename,
        files: {},
      };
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
    ["Start revision", Play],
    ["Library", LibraryBig],
    ["Progress", ChartNoAxesCombined],
    ["Data & backup", Database],
  ] as const;
  const attempted = new Map<string, { score: number; max: number }>();
  const maxMarks = new Map(
    bank.questions.map((q) => [q.id + "@" + q.revision, q.marks]),
  );
  for (const a of bank.attempts) {
    const max = maxMarks.get(a.id + "@" + a.revision)!,
      best = attempted.get(a.id);
    if (!best || a.score / max >= best.score / best.max)
      attempted.set(a.id, { score: a.score, max });
  }
  const active = Object.values(filter).flat().length || query || lo || hi;
  const filters = (
    <>
      {" "}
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
          if (
            name === "Marks"
              ? new Set(all.map((q) => q.marks)).size < 2
              : !filter[name]?.length &&
                (!values.length ||
                  (values.length === 1 &&
                    all.every((q) => fields[name](q).includes(values[0]))))
          )
            return null;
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
                  filter[name]?.length || (name === "Marks" && (lo || hi))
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
    </>
  );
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
              view === v ||
              (v === (single ? "Library" : "Start revision") &&
                view === "Practice")
                ? "current"
                : ""
            }
            onClick={() => navigate(v)}
          >
            <I />
            {v}
          </button>
        ))}
        <button className="local" onClick={() => setLight(!light)}>
          {light ? <Moon /> : <Sun />}
          {light ? "Dark theme" : "Light theme"}
        </button>
      </aside>
      <main>
        <div className="wrap">
          {error && (
            <div role="alert">
              {error}
              <button onClick={() => fail("")}>Dismiss</button>
            </div>
          )}
          {notice && (
            <p role="status" className="selected toast">
              {notice}
            </p>
          )}
          {view === "Start revision" && (
            <>
              <h1>Start revision</h1>
              <div className="hero">
                <div>
                  <h2>{matches.length} matching questions</h2>
                  <p>Each question appears once, in a shuffled order.</p>
                </div>
                <img src="./study.svg" alt="" />
              </div>
              <article>
                <h3>Choose your questions</h3>
                {filters}
              </article>
              <article>
                <h3>Set your goal</h3>
                <div className="line">
                  {["Questions", "Time"].map((m) => (
                    <button
                      key={m}
                      aria-pressed={mode === m}
                      className={mode === m ? "selected" : ""}
                      onClick={() => setMode(m)}
                    >
                      {m === "Time" ? <Timer /> : <BookOpen />}
                      {m}
                    </button>
                  ))}
                </div>
                <div className="goal">
                  {byTime ? (
                    <>
                      <label>
                        Minutes{" "}
                        <input
                          type="number"
                          min={1}
                          max={1440}
                          value={minutes}
                          onChange={(e) => setMinutes(e.target.value)}
                        />
                      </label>
                      <p>
                        Stop when time runs out or the pool is exhausted. You
                        can finish marking the current question.
                      </p>
                    </>
                  ) : (
                    <label>
                      Number of questions{" "}
                      <input
                        type="number"
                        min={1}
                        max={matches.length}
                        placeholder={String(matches.length)}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />{" "}
                      of {matches.length}
                    </label>
                  )}
                </div>
                {!canBegin && (
                  <p>
                    {!matches.length
                      ? "No questions match. Check your filters and enabled banks."
                      : byTime
                        ? "Choose 1–1440 whole minutes."
                        : "Choose a whole number within the available range."}
                  </p>
                )}
                <button
                  disabled={!canBegin}
                  className="primary"
                  onClick={() => begin()}
                >
                  <Shuffle />
                  Begin
                </button>
              </article>
            </>
          )}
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
              {filters}{" "}
              <header>
                <h3>
                  {matches.length}{" "}
                  {matches.length === 1 ? "question" : "questions"}
                </h3>
                <small>
                  {matches.filter((q) => attempted.has(q.id)).length} attempted
                </small>
              </header>
              {!all.length ? (
                <article>
                  No banks loaded.{" "}
                  <button onClick={() => navigate("Data & backup")}>
                    Manage banks
                  </button>
                </article>
              ) : (
                !matches.length && (
                  <article>
                    No questions match.{" "}
                    <button onClick={reset}>Reset filters</button>
                  </article>
                )
              )}
              {matches.slice(page * 10, page * 10 + 10).map((q) => (
                <button
                  className="card"
                  id={"card-" + q.id}
                  key={q.id}
                  onClick={() => begin(q)}
                >
                  <div>
                    <div className="line">
                      <Subject q={q} />
                      <small>
                        {q.board} · {q.topics[0].topic} · {q.topics[0].subtopic}
                      </small>
                    </div>
                    <div className="excerpt">
                      <Glossary.Provider value={q.glossary || {}}>
                        <Text>{q.stem}</Text>
                      </Glossary.Provider>
                    </div>
                    <small>
                      {types[q.type]} &nbsp; · &nbsp; {origin(q)}
                    </small>
                  </div>
                  <b className="push">
                    {attempted.has(q.id) ? (
                      <span className="best">
                        <Check size={16} /> Best {attempted.get(q.id)!.score}/
                        {attempted.get(q.id)!.max}
                      </span>
                    ) : (
                      q.marks + (q.marks === 1 ? " mark" : " marks")
                    )}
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
                {deadline > 0 && q && (
                  <Countdown deadline={deadline} expire={expire} />
                )}
                {q && (
                  <b>
                    Question {index + 1} of {queue.length}
                  </b>
                )}
              </header>
              {expired && q && (
                <p className="selected">
                  Time’s up. Finish marking this question or skip it to end the
                  session.
                </p>
              )}
              {q ? (
                <Glossary.Provider value={q.glossary || {}}>
                  <Practice
                    single={single}
                    expired={expired}
                    key={session + index.toString()}
                    q={q}
                    finish={finish}
                  />
                </Glossary.Provider>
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
                    <button onClick={() => navigate("Start revision")}>
                      New session
                    </button>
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
                <h2>Question banks</h2>
                <p>
                  Enabled banks appear in the library and revision sessions.
                  Your history stays available for every bank.
                </p>
                {bank.packs.map((p) => (
                  <div className="pack" key={p.key}>
                    <div>
                      <strong>{p.name}</strong>
                      <p>{p.description}</p>
                      <small>
                        {p.filename} ·{" "}
                        {new Set(p.refs.map((r) => r.split("@")[0])).size}{" "}
                        {p.refs.length === 1 ? "question" : "questions"}
                      </small>
                    </div>
                    <label>
                      <input
                        type="checkbox"
                        role="switch"
                        aria-label={p.name}
                        checked={p.enabled}
                        onChange={async (e) => {
                          try {
                            setBank(
                              await window.bank("toggle", {
                                key: p.key,
                                enabled: e.target.checked,
                              }),
                            );
                            reset();
                          } catch (err) {
                            fail(String(err));
                          }
                        }}
                      />
                      {p.enabled ? "Loaded" : "Off"}
                    </label>
                  </div>
                ))}
              </article>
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
                {!!preview.length && payload && (
                  <>
                    <h3>
                      {preview.length} questions · {payload.filename}
                    </h3>
                    <label>
                      Bank name
                      <input
                        className="full"
                        value={payload.name}
                        onChange={(e) =>
                          setPack({ ...payload, name: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Description
                      <textarea
                        value={payload.description}
                        onChange={(e) =>
                          setPack({ ...payload, description: e.target.value })
                        }
                      />
                    </label>
                    {preview.map(({ q, status, duplicate }) => (
                      <Glossary.Provider key={q.id} value={q.glossary || {}}>
                        <details>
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
                      </Glossary.Provider>
                    ))}
                    <button
                      disabled={
                        !payload.name.trim() || !payload.description.trim()
                      }
                      className="primary"
                      onClick={commit}
                    >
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
