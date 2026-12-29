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
  Layers,
  Square,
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
  Sigma,
  BookOpen,
  X,
  Calculator,
  ListChecks,
  PenLine,
  CircleCheck,
  ArrowRight,
  Download,
  Check,
  SlidersHorizontal,
  Play,
  Sun,
  Moon,
  Timer,
  Settings,
  RotateCcw,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { version } from "./package.json";
import { FormulaSheet, QuestionTime, sheetFor } from "./study";
import { Trend } from "./trend";
import {
  dailyScores,
  dateRange,
  localDay,
  periods,
  tutorReport,
} from "./stats";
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
      op:
        | "deleteAttempts"
        | "deleteBank"
        | "toggle"
        | "read"
        | "restore"
        | "import"
        | "save",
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
        "Further Maths": Sigma,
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
          <div className="criterion" key={i}>
            <b>+{m.marks}</b>
            <div>
              <Text>{m.criterion}</Text>
            </div>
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
type Draft = {
  choice: string | null;
  attempted: boolean;
  open: boolean;
  score: string;
  errors: string[];
  note: string;
  status: "pending" | "skipped" | "saved";
};
function blank(): Draft {
  return {
    choice: null,
    attempted: false,
    open: false,
    score: "",
    errors: [],
    note: "",
    status: "pending",
  };
}
function suggested(q: Q, choice: string | null) {
  return choice ? String(choice === q.correctOption ? q.marks : 0) : "";
}
function Session({
  recording,
  back,
  queue,
  session,
  single,
  deadline,
  deferred,
  navigate,
  onSave,
}: {
  recording: boolean;
  back: string;
  queue: Q[];
  session: string;
  single: boolean;
  deadline: number;
  deferred: boolean;
  navigate: (v: string) => void;
  onSave: (a: Attempt) => Promise<void>;
}) {
  const [drafts, setDrafts] = useState(() => queue.map(blank));
  const [index, step] = useState(0);
  const [phase, setPhase] = useState<"work" | "confirm" | "review" | "done">(
    "work",
  );
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const expire = useCallback(() => setExpired(true), []);
  const atEnd = deferred && (phase === "work" || phase === "confirm");
  const q = queue[index],
    d = drafts[index];
  const [showSheet, setShowSheet] = useState(localStorage.showSheet === "yes");
  function toggleSheet() {
    localStorage.showSheet = showSheet ? "no" : "yes";
    setShowSheet(!showSheet);
  }
  const sheet = phase === "done" ? undefined : sheetFor(q.subject);
  const saved = drafts.filter((x) => x.status === "saved");
  const answered = drafts.filter((x) => x.attempted).length;
  const open = d.open || phase === "review";
  function edit(patch: Partial<Draft>) {
    setDrafts((prev) =>
      prev.map((x, i) => (i === index ? { ...x, ...patch } : x)),
    );
  }
  function jump(i: number) {
    if (busy) return;
    step(i);
    window.scrollTo(0, 0);
    if (phase === "confirm") setPhase("work");
  }
  function submit() {
    setDrafts((prev) =>
      prev.map((x, i) => ({
        ...x,
        status: "pending",
        score: suggested(queue[i], x.choice),
      })),
    );
    setPhase("review");
    step(0);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (!expired || phase === "done" || phase === "review") return;
    if (deferred) submit();
    else if (!d.open && d.choice)
      edit({ score: suggested(q, d.choice), open: true });
  }, [expired]);
  function advance(next: Draft[], pending: (x: Draft) => boolean) {
    for (let n = 1; n < queue.length; n++) {
      const i = (index + n) % queue.length;
      if (pending(next[i])) {
        jump(i);
        return;
      }
    }
    if (atEnd) setPhase("confirm");
    else setPhase("done");
    window.scrollTo(0, 0);
  }
  function record(attempted: boolean) {
    const next = drafts.map((x, i) =>
      i === index
        ? {
            ...x,
            choice: attempted ? x.choice : null,
            attempted,
            status: attempted ? ("pending" as const) : ("skipped" as const),
          }
        : x,
    );
    setDrafts(next);
    advance(next, (x) => !x.attempted && x.status === "pending");
  }
  async function finish(save = false) {
    if (busy) return;
    if (recording && save && d.status !== "saved") {
      setBusy(true);
      try {
        await onSave({
          uid: crypto.randomUUID(),
          session,
          id: q.id,
          revision: q.revision,
          date: new Date().toISOString(),
          choice: d.choice,
          score: +d.score,
          errors: +d.score === q.marks ? [] : d.errors,
          note: d.note,
        });
      } catch {
        return;
      } finally {
        setBusy(false);
      }
    }
    if (single) {
      navigate(back);
      return;
    }
    const next = drafts.map((x, i): Draft =>
      i === index
        ? { ...x, status: save || x.status === "saved" ? "saved" : "skipped" }
        : x,
    );
    setDrafts(next);
    if (!deferred && deadline && Date.now() >= deadline) {
      setPhase("done");
      window.scrollTo(0, 0);
    } else advance(next, (x) => x.status === "pending");
  }
  const valid =
    d.score !== "" &&
    Number.isInteger(+d.score) &&
    +d.score >= 0 &&
    +d.score <= q.marks;
  const closed = d.status === "saved";
  const reviewing = phase === "review";
  const missed = reviewing && !d.attempted;
  return (
    <div className="reading">
      {sheet && showSheet && (
        <FormulaSheet key={sheet} name={sheet} close={toggleSheet} />
      )}
      <header className="session-head">
        <button className="plain" onClick={() => navigate(back)}>
          <ArrowLeft />
          {back}
        </button>
        {phase !== "done" && (
          <b>
            Question {index + 1} of {queue.length}
          </b>
        )}
        {phase !== "done" && (
          <QuestionTime
            index={index}
            running={phase === "work" && !expired && !d.open && !closed}
          />
        )}
        {sheet && (
          <button aria-pressed={showSheet} onClick={toggleSheet}>
            <BookOpen /> Formula sheet
          </button>
        )}
        {deadline > 0 && !reviewing && phase !== "done" && (
          <Countdown deadline={deadline} expire={expire} />
        )}
        {reviewing && (
          <span className="badge">
            {recording ? "Review · " + saved.length + " marked" : "Review"}
          </span>
        )}
        {atEnd && phase === "work" && (
          <button
            onClick={() => {
              setPhase("confirm");
              window.scrollTo(0, 0);
            }}
          >
            Finish set
          </button>
        )}
      </header>
      {!single && phase !== "done" && (
        <nav className="steps" aria-label="Question navigator">
          {queue.length < 20 ? (
            drafts.map((x, i) => {
              const status =
                x.status === "saved"
                  ? "Marked"
                  : x.attempted
                    ? "Attempted"
                    : x.status === "skipped"
                      ? "Skipped"
                      : "Unanswered";
              return (
                <button
                  key={i}
                  disabled={busy || (expired && !deferred)}
                  title={"Question " + (i + 1) + " · " + status}
                  aria-label={"Go to question " + (i + 1) + " · " + status}
                  aria-current={i === index ? "step" : undefined}
                  data-state={status}
                  onClick={() => jump(i)}
                >
                  <span>{index === i ? i + 1 : ""}</span>
                </button>
              );
            })
          ) : (
            <>
              <progress
                aria-label="Session progress"
                value={
                  atEnd
                    ? answered
                    : recording
                      ? saved.length
                      : drafts.filter((x) => x.status !== "pending").length
                }
                max={queue.length}
              />
              <select
                aria-label="Go to question"
                disabled={busy || (expired && !deferred)}
                value={index}
                onChange={(e) => jump(+e.target.value)}
              >
                {queue.map((x, i) => (
                  <option key={i} value={i}>
                    Question {i + 1}
                  </option>
                ))}
              </select>
            </>
          )}
        </nav>
      )}
      {expired && phase !== "done" && (
        <p className="selected">
          {!recording
            ? "Time’s up. Review your answer before continuing."
            : deferred
              ? "Time’s up. Your answers are locked. Review and mark them below."
              : "Time’s up. Finish marking this question or skip it to end the session."}
        </p>
      )}
      {phase === "done" ? (
        <article className="completion">
          <Check />
          <h2>Session complete</h2>
          {recording ? (
            <p>
              {saved.length} of {queue.length} attempts saved ·{" "}
              {saved.reduce((sum, x) => sum + Number(x.score), 0)} /{" "}
              {queue.reduce(
                (sum, x, i) =>
                  sum + (drafts[i].status === "saved" ? x.marks : 0),
                0,
              )}{" "}
              marks earned on saved questions
            </p>
          ) : (
            <p>Progress recording was off. No attempts were saved.</p>
          )}
          <div className="line">
            <button className="primary" onClick={() => navigate("Progress")}>
              Review progress
            </button>
            <button onClick={() => navigate("Start revision")}>
              New session
            </button>
          </div>
        </article>
      ) : phase === "confirm" ? (
        <article>
          <h2>Ready to mark?</h2>
          <p>
            {answered} of {queue.length} attempted. Submitting stops the timer
            and locks your answers.
          </p>
          <div className="overview">
            {drafts.map((x, i) => (
              <button key={i} onClick={() => jump(i)}>
                {i + 1} · {x.choice || (x.attempted ? "On paper" : "Blank")}
              </button>
            ))}
          </div>
          <footer>
            <button onClick={() => jump(index)}>Keep working</button>
            <button className="primary" onClick={submit}>
              Submit & review
            </button>
          </footer>
        </article>
      ) : (
        <Glossary.Provider value={open ? q.glossary || {} : null}>
          <article className="paper" data-id={q.id} key={q.id}>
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
                      : d.choice === k
                        ? "selected"
                        : "")
                  }
                  aria-pressed={d.choice === k}
                  disabled={open || expired}
                  onClick={() =>
                    edit({ choice: k, attempted: true, status: "pending" })
                  }
                >
                  <b>{k}</b>
                  <Text>{o}</Text>
                  {d.choice === k && <Check className="push" />}
                </button>
              );
            })}
            {!open ? (
              <footer>
                <button onClick={() => (atEnd ? record(false) : finish())}>
                  Skip
                </button>
                {atEnd ? (
                  <button
                    className="primary"
                    disabled={!!q.options.length && !d.choice}
                    onClick={() => record(true)}
                  >
                    {q.options.length
                      ? "Next question"
                      : d.attempted
                        ? "Attempted · Next"
                        : "Mark attempted"}
                    <ChevronRight />
                  </button>
                ) : (
                  <button
                    className="primary"
                    disabled={!!q.options.length && !d.choice}
                    onClick={() =>
                      edit({
                        open: true,
                        status: "pending",
                        attempted: true,
                        score: suggested(q, d.choice),
                      })
                    }
                  >
                    {d.choice ? "Check answer" : "Reveal answer"}
                  </button>
                )}
              </footer>
            ) : (
              <>
                {missed ? (
                  <p>Left unanswered</p>
                ) : (
                  d.choice && (
                    <h3>
                      {d.choice === q.correctOption
                        ? "Correct"
                        : "Your answer was " + d.choice}
                    </h3>
                  )
                )}
                <Solution q={q} />
              </>
            )}
          </article>
          {open && (
            <div className="scoring">
              {!recording ? (
                <footer>
                  <small>Progress recording off</small>
                  <button className="primary" onClick={() => finish()}>
                    {single ? "Return to " + back : "Continue"}
                    <ChevronRight />
                  </button>
                </footer>
              ) : closed || missed ? (
                <footer>
                  <b>
                    {closed
                      ? "Saved · " + d.score + " / " + q.marks
                      : "Unanswered · No score"}
                  </b>
                  <button className="primary" onClick={() => finish()}>
                    Continue
                    <ChevronRight />
                  </button>
                </footer>
              ) : (
                <>
                  {valid && +d.score < q.marks && (
                    <div className="mistakes">
                      <small>Errors</small>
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
                          aria-pressed={d.errors.includes(x)}
                          className={d.errors.includes(x) ? "selected" : ""}
                          onClick={() => edit({ errors: toggle(d.errors, x) })}
                        >
                          {x}
                        </button>
                      ))}
                    </div>
                  )}
                  <footer>
                    <label>
                      Marks{" "}
                      <input
                        type="number"
                        min={0}
                        max={q.marks}
                        value={d.score}
                        onChange={(e) => edit({ score: e.target.value })}
                      />{" "}
                      / {q.marks}
                    </label>
                    <textarea
                      aria-label="Revision note"
                      rows={1}
                      placeholder="Optional note"
                      value={d.note}
                      onChange={(e) => edit({ note: e.target.value })}
                    />
                    <button
                      disabled={busy}
                      className="plain"
                      onClick={() => finish()}
                    >
                      Skip without saving
                    </button>
                    <button
                      disabled={!valid || busy}
                      className="primary"
                      onClick={() => finish(true)}
                    >
                      {single
                        ? "Save & return"
                        : expired && !deferred
                          ? "Save & finish"
                          : "Save & continue"}
                      <ChevronRight />
                    </button>
                  </footer>
                </>
              )}
            </div>
          )}
        </Glossary.Provider>
      )}
    </div>
  );
}
function Progress({ bank }: { bank: Bank }) {
  const [from, start] = useState(""),
    [to, end] = useState(""),
    [selectedSubject, choose] = useState(""),
    [notes, include] = useState(false),
    [period, setPeriod] = useState("Lifetime");
  const [lower, upper] = dateRange(period, from, to);
  const refs = new Map(bank.questions.map((q) => [q.id + "@" + q.revision, q]));
  const topics: Record<string, number[]> = Object.create(null),
    errors: Record<string, number> = Object.create(null);
  let earned = 0,
    possible = 0;
  const counts = new Map<string, number>();
  const inRange = bank.attempts.flatMap((a) => {
    const number = (counts.get(a.id) || 0) + 1;
    counts.set(a.id, number);
    const day = localDay(new Date(a.date));
    if ((lower && day < lower) || (upper && day > upper)) return [];
    const key = a.id + "@" + a.revision;
    return [{ a, number, key, q: refs.get(key)! }];
  });
  const subjects = unique(inRange.map(({ q }) => q.subject));
  const subject = subjects.includes(selectedSubject) ? selectedSubject : "";
  const attempts = inRange.flatMap(({ a, number, key, q }) => {
    if (subject && q.subject !== subject) return [];
    earned += a.score;
    possible += q.marks;
    for (const t of unique(q.topics.map((t) => q.subject + " / " + t.topic))) {
      const pair = (topics[t] ??= [0, 0]);
      pair[0] += a.score;
      pair[1] += q.marks;
    }
    for (const e of a.errors) errors[e] = (errors[e] || 0) + 1;
    return [
      {
        ...a,
        questionKey: key,
        attemptNumber: number,
        available: q.marks,
        subject: q.subject,
        stem: q.stem,
        options: q.options,
        correct: q.correctOption,
      },
    ];
  });
  const days = dailyScores(attempts);
  const report = tutorReport(attempts, notes);
  return (
    <>
      <header>
        <h1>Progress</h1>
        <select
          aria-label="Time range"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          {periods.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </header>
      {period === "Custom" && (
        <div className="line dates">
          <label>
            From{" "}
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => start(e.target.value)}
            />
          </label>
          <label>
            To{" "}
            <input
              type="date"
              value={to}
              min={from}
              onChange={(e) => end(e.target.value)}
            />
          </label>
          {from && to && from > to && (
            <small>Choose an end date on or after the start date.</small>
          )}
        </div>
      )}
      <div className="tabs subjects">
        {["", ...subjects].map((x) => (
          <button
            key={x}
            aria-pressed={subject === x}
            onClick={() => choose(x)}
          >
            {x || "All subjects"}
          </button>
        ))}
      </div>
      <div className="metrics">
        {[
          [
            possible ? Math.round((100 * earned) / possible) + "%" : "—",
            "Score",
          ],
          [earned + " / " + possible, "Marks earned"],
          [attempts.length, "Attempts"],
          [days.length, "Study days"],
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
          <Trend days={days} />
          <div className="graphs">
            <article>
              <h3>Scores by module</h3>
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
        <p>
          One entry per question, with attempts in order. Paper answers include
          only your score, tagged mistakes and any notes you choose to share.
        </p>
        <div className="line">
          <label>
            <input
              type="checkbox"
              onChange={(e) => include(e.target.checked)}
            />{" "}
            Include notes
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
            {localDay(new Date(a.date))} · Attempt {a.attemptNumber} · {a.score}
            /{a.available}
          </b>
          <Glossary.Provider value={refs.get(a.questionKey)!.glossary || {}}>
            <Text>{refs.get(a.questionKey)!.stem}</Text>
          </Glossary.Provider>
          {a.errors.join(", ")} {a.note}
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
  const [recording, record] = useState(localStorage.recordProgress !== "off");
  const [hideAI, hide] = useState(localStorage.hideAI === "yes");
  const [back, setBack] = useState("Library");
  const [resolved, setResolved] = useState(false);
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
    [deferred, setDeferred] = useState(false);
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
    [session, setSession] = useState("");
  const [preview, setPreview] = useState<Review>([]),
    [payload, setPack] = useState<Payload>();
  const [deleteKey, setDeleteKey] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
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
        ".filters > details[open]:not(.pinned)",
      )) {
        if (!el.contains(e.target as Node)) el.open = false;
      }
    }
    document.addEventListener("pointerdown", closeFilters);
    return () => document.removeEventListener("pointerdown", closeFilters);
  }, []);
  const visibleQuestions = bank.questions.filter(
    (q) => !hideAI || q.origin === "past_paper",
  );
  const byRef = new Map(
    visibleQuestions.map((q) => [q.id + "@" + q.revision, q]),
  );
  const visibleAttempts = bank.attempts.filter((a) =>
    byRef.has(a.id + "@" + a.revision),
  );
  const enabled = new Set(bank.packs.flatMap((p) => (p.enabled ? p.refs : [])));
  const latest = new Map<string, Q>();
  for (const q of visibleQuestions)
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
    Module: (q) => q.topics.map((t) => JSON.stringify([q.subject, t.topic])),
    Topic: (q) =>
      q.topics
        .filter((t) => accepts("Module", JSON.stringify([q.subject, t.topic])))
        .map((t) => JSON.stringify([q.subject, t.subtopic])),
    Type: (q) => [types[q.type]],
    Origin: (q) => [origin(q)],
    Tags: (q) => q.tags,
  };
  const [status, setStatus] = useState("All");
  const [sort, order] = useState("Default order");
  const recent = new Map<string, Attempt>(),
    firstMiss = new Map<string, Attempt>(),
    missed = new Map<string, Attempt>();
  for (const a of visibleAttempts) {
    recent.set(a.id, a);
    if (a.score < byRef.get(a.id + "@" + a.revision)!.marks) {
      missed.set(a.id, a);
      const first = firstMiss.get(a.id);
      if (!first || Date.parse(a.date) < Date.parse(first.date))
        firstMiss.set(a.id, a);
    }
  }
  function rank(q: Q) {
    const a = recent.get(q.id);
    return !a ? 0 : missed.get(q.id) === a ? 1 : 2;
  }
  const categories = ["All", "Unattempted", "Missed marks", "Completed"];
  const hasStatus = (q: Q, x: string) =>
    x === "All" || categories[rank(q) + 1] === x;
  const [retrySort, setRetrySort] = useState("Newest");
  const retries = all.filter((q) => missed.has(q.id));
  const reviewList = retries
    .filter((q) => rank(q) === (resolved ? 2 : 1))
    .sort((a, b) => {
      const left = missed.get(a.id)!,
        right = missed.get(b.id)!;
      const newest = Date.parse(right.date) - Date.parse(left.date);
      if (retrySort === "Oldest") return -newest;
      if (retrySort === "By subject")
        return a.subject.localeCompare(b.subject) || newest;
      if (retrySort === "By error type") {
        const x = left.errors[0],
          y = right.errors[0];
        if (!x || !y) return Number(!!y) - Number(!!x) || newest;
        return x.localeCompare(y) || newest;
      }
      return newest;
    });

  const pool = all.filter(
    (q) =>
      q.stem.toLowerCase().includes(query.trim().toLowerCase()) &&
      q.marks >= +lo &&
      (!hi || q.marks <= +hi) &&
      Object.entries(fields).every(
        ([name, get]) =>
          !filter[name]?.length || get(q).some((x) => accepts(name, x)),
      ),
  );
  const matches = pool.filter((q) => hasStatus(q, status));
  if (sort === "Default order") matches.sort((a, b) => rank(a) - rank(b));
  if (sort === "Most marks") matches.sort((a, b) => b.marks - a.marks);
  if (sort === "Fewest marks") matches.sort((a, b) => a.marks - b.marks);
  if (sort === "Subject")
    matches.sort((a, b) => a.subject.localeCompare(b.subject));
  useEffect(() => {
    const last = Math.max(0, Math.ceil(matches.length / 10) - 1);
    if (page > last) paginate(last);
  }, [page, matches.length]);
  function reset() {
    setStatus("All");
    update({});
    search("");
    min("");
    max("");
    paginate(0);
  }
  const [shuffle, setShuffle] = useState<Map<string, number>>(new Map());
  function navigate(v: string) {
    setDeleteKey(null);
    if (v === "Start revision") {
      // Keep the same shuffled order as filters and the requested count change.
      const ids = all.map((q) => q.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      setShuffle(new Map(ids.map((id, i) => [id, i])));
    }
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
  const selected =
    view === "Start revision" && canBegin
      ? [...matches]
          .sort((a, b) => (shuffle.get(a.id) ?? 0) - (shuffle.get(b.id) ?? 0))
          .slice(0, byTime ? matches.length : count)
      : [];
  function begin(single?: Q) {
    if (!single && !canBegin) return;
    setBack(view === "Missed marks" ? "Missed marks" : "Library");
    setSingle(!!single);

    setDeadline(!single && byTime ? Date.now() + Number(minutes) * 60000 : 0);
    returnTo.current = single ? { id: single.id, top: window.scrollY } : null;
    setQueue(single ? [single] : selected);
    setSession(crypto.randomUUID());
    navigate("Practice");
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
          throw Error("Invalid Past Paper Practice backup");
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
    ["Missed marks", RotateCcw],
    ["Data & backup", Database],
  ] as const;
  const attempted = new Map<string, { score: number; max: number }>();
  const maxMarks = new Map(
    bank.questions.map((q) => [q.id + "@" + q.revision, q.marks]),
  );
  for (const a of visibleAttempts) {
    const max = maxMarks.get(a.id + "@" + a.revision)!,
      best = attempted.get(a.id);
    if (!best || a.score / max >= best.score / best.max)
      attempted.set(a.id, { score: a.score, max });
  }
  const active =
    status !== "All" ||
    Object.values(filter).flat().length ||
    query ||
    lo ||
    hi;
  const filters = (
    <>
      {" "}
      <div className="search">
        <Search />
        <input
          aria-label="Search questions"
          placeholder="Search question text…"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            paginate(0);
          }}
        />
        {query && (
          <button
            className="plain"
            aria-label="Clear search"
            onClick={() => {
              search("");
              paginate(0);
            }}
          >
            <X />
          </button>
        )}
      </div>
      <div className="line filters">
        <SlidersHorizontal />
        {[...Object.keys(fields), "Marks"].map((name) => {
          const pinned =
            view === "Library" &&
            !!(filter[name]?.length || (name === "Marks" && (lo || hi)));
          const hierarchy = name === "Topic" || name === "Module";
          const option = (v: string) => (
            <label key={v}>
              <input
                type="checkbox"
                checked={!!filter[name]?.includes(v)}
                onChange={() => {
                  update({
                    ...filter,
                    ...(name === "Subject"
                      ? { Module: [], Topic: [] }
                      : name === "Module"
                        ? { Topic: [] }
                        : {}),
                    [name]: toggle(filter[name] || [], v),
                  });
                  paginate(0);
                }}
              />
              {hierarchy ? JSON.parse(v)[1] : v}
            </label>
          );
          const values =
            name === "Marks"
              ? []
              : unique(
                  all
                    .filter(
                      (q) =>
                        !["Module", "Topic"].includes(name) ||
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
              name={pinned ? undefined : "filters"}
              className={pinned ? "pinned" : ""}
              open={pinned || undefined}
              onToggle={(e) => {
                const el = e.currentTarget;
                if (el.open && !pinned) {
                  const panel = el.querySelector("section")!;
                  panel.style.left = "0px";
                  panel.style.right = "auto";
                  panel.style.left =
                    Math.min(
                      0,
                      innerWidth - panel.getBoundingClientRect().right - 20,
                    ) + "px";
                }
              }}
              onKeyDown={(e) => {
                if (!pinned && e.key === "Escape") e.currentTarget.open = false;
              }}
            >
              <summary
                onClick={(e) => {
                  if (pinned) e.preventDefault();
                }}
                className={
                  filter[name]?.length || (name === "Marks" && (lo || hi))
                    ? "selected"
                    : ""
                }
              >
                {name}{" "}
                {filter[name]?.length ? <em>{filter[name].length}</em> : ""}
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
                ) : hierarchy && filter.Subject?.length !== 1 ? (
                  unique(values.map((v) => JSON.parse(v)[0])).map((subject) => {
                    const locked =
                      pinned &&
                      filter[name]?.some((v) => JSON.parse(v)[0] === subject);
                    return (
                      <details
                        key={subject}
                        className={"group" + (locked ? " locked" : "")}
                        open={locked || undefined}
                      >
                        <summary
                          onClick={(e) => {
                            if (locked) e.preventDefault();
                          }}
                        >
                          {subject}
                          <ChevronDown size={14} />
                        </summary>
                        {values
                          .filter((v) => JSON.parse(v)[0] === subject)
                          .map(option)}
                      </details>
                    );
                  })
                ) : (
                  values.map(option)
                )}
                <button
                  onClick={(e) => {
                    if (pinned) {
                      if (name === "Marks") {
                        min("");
                        max("");
                      } else
                        update({
                          ...filter,
                          [name]: [],
                          ...(name === "Subject"
                            ? { Module: [], Topic: [] }
                            : name === "Module"
                              ? { Topic: [] }
                              : {}),
                        });
                      paginate(0);
                    }
                    e.currentTarget.closest("details")!.open = false;
                  }}
                >
                  {pinned ? "Clear " + name.toLowerCase() : "Done"}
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
  const done = all.filter((q) => rank(q) === 2).length;
  const coverage = all.length ? Math.round((done / all.length) * 100) : 0;
  return (
    <>
      <aside>
        <div
          className="brand"
          aria-label="Past Paper Practice by JM"
          tabIndex={0}
        >
          <Layers size={27} />
          {["ast", "aper", "ractice"].map((end) => (
            <span key={end}>
              P<span>{end}</span>
            </span>
          ))}
          <small>by JM</small>
        </div>

        {nav.map(([v, I]) => {
          const ending = view === "Practice" && v === "Start revision";
          return (
            <button
              key={v}
              className={
                ending
                  ? "end-revision"
                  : view === v || (single && v === back && view === "Practice")
                    ? "current"
                    : ""
              }
              onClick={() => navigate(v)}
            >
              {ending ? <Square /> : <I />}
              <span>{ending ? "End revision" : v}</span>
              {v === "Library" && <span className="counter">{all.length}</span>}
            </button>
          );
        })}
        <div className="coverage">
          <div className="line">
            Library progress<b className="push">{coverage}%</b>
          </div>
          <progress max={all.length || 1} value={done} />
          <small>
            {done} of {all.length} completed
          </small>
        </div>
        <button
          className={"local " + (view === "Settings" ? "current" : "")}
          onClick={() => navigate("Settings")}
        >
          <Settings />
          Settings
        </button>
        <small className="version">v{version}</small>
      </aside>
      <main>
        <div className={"wrap " + (view === "Library" ? "library" : "")}>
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
          {!recording &&
            ["Library", "Start revision", "Missed marks", "Progress"].includes(
              view,
            ) && (
              <div className="paused">
                Progress recording is off{" "}
                <button className="plain" onClick={() => navigate("Settings")}>
                  Settings
                </button>
              </div>
            )}
          {view === "Start revision" && (
            <>
              <header>
                <h1>Start revision</h1>
                <small className="line">
                  <Shuffle size={15} /> Shuffled without repeats
                </small>
              </header>
              <div className="setup">
                <div>
                  <article>
                    <h3>
                      <span className="num">1</span>Choose questions
                    </h3>
                    {filters}
                    <div className="line">
                      <label>Practice</label>
                      <select
                        aria-label="Completion filter"
                        value={status}
                        onChange={(e) => {
                          setStatus(e.target.value);
                          paginate(0);
                        }}
                      >
                        {categories.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </div>
                  </article>
                  <article>
                    <h3>
                      <span className="num">2</span>Set your goal
                    </h3>
                    <div className="segmented">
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
                          <fieldset>
                            <legend>Show answers</legend>
                            {[
                              "After each question",
                              "At the end of the set",
                            ].map((label, i) => (
                              <label key={label}>
                                <input
                                  type="radio"
                                  name="feedback"
                                  checked={deferred === !!i}
                                  onChange={() => setDeferred(!!i)}
                                />
                                {label}
                              </label>
                            ))}
                          </fieldset>
                          <p>
                            {!recording
                              ? deferred
                                ? "Review your answers together after submission or when the timer ends."
                                : "Reveal each answer and continue without scoring."
                              : deferred
                                ? "Select MCQ answers and mark paper questions attempted. Review after submission or when the timer ends."
                                : "Check and mark as you go. When time ends, finish marking the current question."}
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
                  </article>
                </div>
                <article className="summary">
                  <small>SESSION SUMMARY</small>
                  <h2>
                    Attempting <strong>{selected.length}</strong> out of{" "}
                    <strong>{matches.length}</strong> matching{" "}
                    {matches.length === 1 ? "question" : "questions"}
                  </h2>
                  <ol className="planned">
                    {selected.map((q) => (
                      <li key={q.id} data-id={q.id}>
                        <Subject q={q} />
                        <div className="excerpt">
                          <Text>{q.stem}</Text>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="target">
                    <Timer size={16} />
                    {byTime
                      ? (minutes || 0) + " min"
                      : selected.length +
                        (selected.length === 1
                          ? " question"
                          : " questions")}{" "}
                    · {byTime && deferred ? "Review at end" : "Check as you go"}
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
                    Begin <ArrowRight />
                  </button>
                </article>
              </div>
            </>
          )}
          {view === "Library" && (
            <>
              <header>
                <div>
                  <h1>Question library</h1>
                </div>
                <button onClick={() => navigate("Data & backup")}>
                  <Upload /> Import questions
                </button>
              </header>
              <div className="tools">{filters}</div>
              <header className="listbar">
                <div className="tabs">
                  {categories.map((x) => (
                    <button
                      key={x}
                      aria-pressed={status === x}
                      onClick={() => {
                        setStatus(x);
                        paginate(0);
                      }}
                    >
                      {x}
                      <span>{pool.filter((q) => hasStatus(q, x)).length}</span>
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Sort questions"
                  value={sort}
                  onChange={(e) => {
                    order(e.target.value);
                    paginate(0);
                  }}
                >
                  {[
                    "Default order",
                    "Most marks",
                    "Fewest marks",
                    "Subject",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </header>
              {!!matches.length && (
                <div className="columns">
                  <span>Question</span>
                  <span>Type</span>
                  <span>Marks</span>
                  <span>Best</span>
                  <span />
                </div>
              )}
              {!all.length ? (
                <article>
                  {hideAI
                    ? "No past papers available. AI-generated questions are hidden in Settings."
                    : "No banks loaded."}{" "}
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
                  <div className="entry">
                    <div className="excerpt">
                      <Text>{q.stem}</Text>
                    </div>
                    <div className="metadata">
                      <Subject q={q} />
                      <span>{q.board}</span>
                      <span>{q.topics[0].topic}</span>
                      <span>{q.topics[0].subtopic}</span>
                      <span>{origin(q)}</span>
                    </div>
                  </div>
                  <span className="kind">
                    {q.type === "mcq" ? (
                      <ListChecks />
                    ) : q.type === "written" ? (
                      <PenLine />
                    ) : (
                      <Calculator />
                    )}
                    {types[q.type]}
                  </span>
                  <b>{q.marks}</b>
                  {attempted.has(q.id) ? (
                    <span
                      className={"best " + (rank(q) === 1 ? "lost" : "")}
                      title={
                        rank(q) === 1
                          ? "Marks missed on latest attempt"
                          : "Full marks"
                      }
                    >
                      {rank(q) === 1 ? <RotateCcw /> : <CircleCheck />}
                      <span className="sr">Best </span>
                      {attempted.get(q.id)!.score}/{attempted.get(q.id)!.max}
                    </span>
                  ) : (
                    <span className="blank">—</span>
                  )}
                  <ChevronRight />
                </button>
              ))}
              <div className="list-end">
                {matches.length}{" "}
                {matches.length === 1 ? "question" : "questions"}
              </div>
              {matches.length > 10 && (
                <footer>
                  <button
                    disabled={!page}
                    onClick={() => {
                      paginate(page - 1);
                      window.scrollTo(0, 0);
                    }}
                  >
                    Previous
                  </button>
                  {page + 1} / {Math.ceil(matches.length / 10)}
                  <button
                    disabled={(page + 1) * 10 >= matches.length}
                    onClick={() => {
                      paginate(page + 1);
                      window.scrollTo(0, 0);
                    }}
                  >
                    Next
                  </button>
                </footer>
              )}
            </>
          )}
          {view === "Practice" && (
            <Session
              key={session}
              recording={recording}
              back={back}
              session={session}
              queue={queue}
              single={single}
              deadline={deadline}
              deferred={!!deadline && deferred}
              navigate={navigate}
              onSave={async (a) => {
                try {
                  if (recording) setBank(await window.bank("save", a));
                } catch (e) {
                  fail(String(e));
                  throw e;
                }
              }}
            />
          )}
          {view === "Progress" && (
            <Progress
              bank={{
                ...bank,
                questions: visibleQuestions,
                attempts: visibleAttempts,
              }}
            />
          )}
          {view === "Settings" && (
            <div className="reading">
              <h1>Settings</h1>
              <article>
                <h3>Theme</h3>
                <div className="segmented">
                  <button
                    className={!light ? "selected" : ""}
                    aria-pressed={!light}
                    onClick={() => setLight(false)}
                  >
                    <Moon />
                    Dark theme
                  </button>
                  <button
                    className={light ? "selected" : ""}
                    aria-pressed={light}
                    onClick={() => setLight(true)}
                  >
                    <Sun />
                    Light theme
                  </button>
                </div>
              </article>
              <article>
                <h3>Revision</h3>
                <label className="setting">
                  <span>
                    <b>Record progress</b>
                    <small>
                      Ask for marks and save attempts. When off, show answers
                      without scoring. Your existing history stays intact.
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label="Record progress"
                    checked={recording}
                    onChange={(e) => {
                      record(e.target.checked);
                      localStorage.recordProgress = e.target.checked
                        ? "on"
                        : "off";
                    }}
                  />
                </label>
                <label className="setting">
                  <span>
                    <b>Hide AI-generated questions</b>
                    <small>
                      Show past papers only in revision, progress and tutor
                      reports. Full backups still contain everything.
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label="Hide AI-generated questions"
                    checked={hideAI}
                    onChange={(e) => {
                      hide(e.target.checked);
                      localStorage.hideAI = e.target.checked ? "yes" : "no";
                      reset();
                    }}
                  />
                </label>
              </article>
            </div>
          )}
          {view === "Missed marks" && (
            <>
              <header>
                <h1>Missed marks</h1>
                <label>
                  Sort by{" "}
                  <select
                    aria-label="Sort missed marks"
                    value={retrySort}
                    onChange={(e) => setRetrySort(e.target.value)}
                  >
                    {["Newest", "Oldest", "By subject", "By error type"].map(
                      (option) => (
                        <option key={option}>{option}</option>
                      ),
                    )}
                  </select>
                </label>
              </header>
              <div className="tabs subjects">
                {["To retry", "Mastered"].map((x, i) => (
                  <button
                    key={x}
                    aria-pressed={resolved === !!i}
                    onClick={() => setResolved(!!i)}
                  >
                    {x}
                    <span>
                      {retries.filter((q) => rank(q) === i + 1).length}
                    </span>
                  </button>
                ))}
              </div>
              {!reviewList.length && (
                <article>
                  {resolved
                    ? "Questions you retry for full marks will appear here."
                    : "No missed marks to retry in your loaded banks."}
                </article>
              )}
              {reviewList.map((q) => {
                const a = missed.get(q.id)!,
                  old = byRef.get(a.id + "@" + a.revision)!;
                return (
                  <article key={q.id} className="retry">
                    <header>
                      <Subject q={old} />
                      <small>
                        {localDay(new Date(a.date))} · {a.score}/{old.marks}{" "}
                        marks
                      </small>
                      <span className="badge">
                        First missed {age(firstMiss.get(q.id)!.date)}
                      </span>
                      <button className="primary push" onClick={() => begin(q)}>
                        <RotateCcw />
                        Retry
                      </button>
                    </header>
                    <Text>{old.stem}</Text>
                    <div className="line">
                      {a.choice && <b>Chose {a.choice}</b>}
                      {a.errors.map((e) => (
                        <span className="badge" key={e}>
                          {e}
                        </span>
                      ))}
                      {a.note}
                    </div>
                    <details>
                      <summary>Review missed attempt</summary>
                      <Glossary.Provider value={old.glossary || {}}>
                        {old.images.map((image, i) => (
                          <img key={i} src={image} alt={old.media[i].alt} />
                        ))}
                        {old.options.map((o, i) => (
                          <Text key={i}>{"ABCD"[i] + ". " + o}</Text>
                        ))}
                        <Solution q={old} />
                      </Glossary.Provider>
                    </details>
                    {q.revision !== old.revision && (
                      <small>Retry uses the latest loaded version.</small>
                    )}
                  </article>
                );
              })}
            </>
          )}

          {view === "Data & backup" && (
            <>
              <h1>Data & backup</h1>
              <History
                bank={bank}
                remove={async (ids) => {
                  try {
                    setBank(await window.bank("deleteAttempts", ids));
                  } catch (err) {
                    fail(String(err));
                  }
                }}
              />
              <article>
                <h2>Question banks</h2>
                <p>
                  Enabled banks appear in the library and revision sessions.
                  Your history stays available for every bank.
                </p>
                {!bank.packs.length && (
                  <p>No question banks. Import a bank below.</p>
                )}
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
                    <div className="line push">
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
                      {deleteKey === p.key ? (
                        <div>
                          <p>
                            Remove this bank? Saved attempts will stay in your
                            history.
                          </p>
                          <div className="line">
                            <button
                              disabled={deleting}
                              onClick={() => setDeleteKey(null)}
                            >
                              Cancel
                            </button>
                            <button
                              disabled={deleting}
                              onClick={async () => {
                                setDeleting(true);
                                try {
                                  setBank(
                                    await window.bank("deleteBank", {
                                      key: p.key,
                                    }),
                                  );
                                  setDeleteKey(null);
                                  reset();
                                  notify("Bank deleted");
                                } catch (err) {
                                  fail(String(err));
                                } finally {
                                  setDeleting(false);
                                }
                              }}
                            >
                              Confirm delete
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          disabled={deleting}
                          aria-label={"Delete bank " + p.name}
                          onClick={() => setDeleteKey(p.key)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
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
                    {hideAI &&
                      preview.some((x) => x.q.origin === "ai_generated") && (
                        <p>
                          AI-generated questions are hidden. Confirming still
                          imports the whole bank.
                        </p>
                      )}
                    {preview
                      .filter((x) => !hideAI || x.q.origin === "past_paper")
                      .map(({ q, status, duplicate }) => (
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
                        "past-paper-practice-backup",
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

function age(date: string) {
  const today = Date.parse(localDay(new Date()));
  const then = Date.parse(localDay(new Date(date)));
  const days = Math.round((today - then) / 86400000);
  return days === 0 ? "today" : days === 1 ? "1 day ago" : days + " days ago";
}

function History({
  bank,
  remove,
}: {
  bank: Bank;
  remove: (ids: string[]) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const questions = new Map(
    bank.questions.map((q) => [q.id + "@" + q.revision, q]),
  );
  const days = new Map<string, Attempt[]>();
  const sessions = new Map<string, Attempt[]>();
  for (const a of [...bank.attempts].reverse()) {
    const day = localDay(new Date(a.date));
    if (!days.has(day)) days.set(day, []);
    if (!sessions.has(a.session)) sessions.set(a.session, []);
    days.get(day)!.push(a);
    sessions.get(a.session)!.push(a);
  }
  function deletion(label: string, items: Attempt[], description: string) {
    return (
      <button
        disabled={busy}
        onClick={async () => {
          if (
            !window.confirm(
              "Permanently delete " +
                description +
                " (" +
                items.length +
                " " +
                (items.length === 1 ? "attempt" : "attempts") +
                ") including scores, errors and notes? This cannot be undone.",
            )
          )
            return;
          setBusy(true);
          try {
            await remove(items.map((a) => a.uid));
          } finally {
            setBusy(false);
          }
        }}
      >
        {label}
      </button>
    );
  }
  return (
    <article className="history">
      <h2>Manage progress</h2>
      {!bank.attempts.length ? (
        <p>No saved attempts.</p>
      ) : (
        <details>
          <summary>Saved attempts ({bank.attempts.length})</summary>
          {[...days.keys()]
            .sort()
            .reverse()
            .map((day) => {
              const items = days.get(day)!;
              const sessionIds = new Set(items.map((a) => a.session));
              return (
                <details
                  key={day}
                  onToggle={(e) => {
                    const open = e.currentTarget.open;
                    setExpanded((days) =>
                      open ? [...days, day] : days.filter((d) => d !== day),
                    );
                  }}
                >
                  <summary>
                    {day} · {items.length}{" "}
                    {items.length === 1 ? "attempt" : "attempts"}
                  </summary>
                  <div className="line">
                    {deletion("Delete day", items, "all progress on " + day)}
                  </div>
                  {expanded.includes(day) &&
                    [...sessionIds].map((id) => {
                      const session = sessions.get(id)!;
                      const start = new Date(
                        session[session.length - 1].date,
                      ).toLocaleString();
                      return (
                        <div key={id}>
                          <div className="pack">
                            <b>Session · {start}</b>
                            {deletion(
                              "Delete session",
                              session,
                              "the entire session starting " + start,
                            )}
                          </div>
                          {session
                            .filter((a) => localDay(new Date(a.date)) === day)
                            .map((a) => {
                              const q = questions.get(a.id + "@" + a.revision)!;
                              const time = new Date(
                                a.date,
                              ).toLocaleTimeString();
                              return (
                                <div key={a.uid} className="pack">
                                  <div>
                                    <small>
                                      {time} · {q.subject} · {a.score}/{q.marks}{" "}
                                      marks
                                    </small>
                                    <Text>{q.stem}</Text>
                                    {a.errors.join(", ")} {a.note}
                                  </div>
                                  {deletion(
                                    "Delete attempt",
                                    [a],
                                    q.subject + " at " + time + " on " + day,
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      );
                    })}
                </details>
              );
            })}
        </details>
      )}
    </article>
  );
}
