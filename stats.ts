export function localDay(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export const periods = [
  "Today",
  "Last week",
  "Last month",
  "Last year",
  "Lifetime",
  "Custom",
];
export function dateRange(
  period: string,
  from: string,
  to: string,
  now = new Date(),
) {
  if (period === "Custom") return [from, to];
  if (period === "Lifetime") return ["", ""];
  const start = new Date(now);
  if (period === "Last week") start.setDate(start.getDate() - 6);
  if (period === "Last month" || period === "Last year") {
    const day = start.getDate();
    start.setDate(1);
    start.setMonth(start.getMonth() - (period === "Last month" ? 1 : 12));
    const last = new Date(
      start.getFullYear(),
      start.getMonth() + 1,
      0,
    ).getDate();
    start.setDate(Math.min(day, last) + 1);
  }
  return [localDay(start), localDay(now)];
}
type Score = {
  date: string;
  subject: string;
  score: number;
  available: number;
};
type Totals = { earned: number; possible: number };
export function dailyScores(attempts: Score[]) {
  const days = new Map<string, Map<string, Totals>>();
  for (const a of attempts) {
    const key = localDay(new Date(a.date));
    const day = days.get(key) ?? new Map<string, Totals>();
    const row = day.get(a.subject) ?? { earned: 0, possible: 0 };
    row.earned += a.score;
    row.possible += a.available;
    day.set(a.subject, row);
    days.set(key, day);
  }
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, subjects]) => {
      let earned = 0,
        possible = 0;
      for (const row of subjects.values()) {
        earned += row.earned;
        possible += row.possible;
      }
      return {
        day,
        time: Date.parse(day) / 86400000,
        subjects,
        value: (100 * earned) / possible,
      };
    });
}
// Fit one percentage per study day, preserving the gaps between dates.
export function fit(days: { time: number; value: number }[]) {
  if (days.length < 2) return null;
  const x = days.reduce((s, d) => s + d.time, 0) / days.length;
  const y = days.reduce((s, d) => s + d.value, 0) / days.length;
  const variance = days.reduce((s, d) => s + (d.time - x) ** 2, 0);
  if (!variance) return null;
  const slope =
    days.reduce((s, d) => s + (d.time - x) * (d.value - y), 0) / variance;
  return (day: number) => y + slope * (day - x);
}
type Response = {
  questionKey: string;
  subject: string;
  stem: string;
  available: number;
  score: number;
  choice: string | null;
  options: string[];
  correct: string | null;
  errors: string[];
  note: string;
};
export function tutorReport(attempts: Response[], notes: boolean) {
  const groups = new Map<
    string,
    {
      subject: string;
      question: string;
      marks: number;
      options?: string[];
      correct?: string;
      answers: object[];
    }
  >();
  for (const a of attempts) {
    if (!groups.has(a.questionKey))
      groups.set(a.questionKey, {
        subject: a.subject,
        question: a.stem,
        marks: a.available,
        ...(a.correct ? { options: a.options, correct: a.correct } : {}),
        answers: [],
      });
    groups
      .get(a.questionKey)!
      .answers.push({
        score: a.score,
        ...(a.choice ? { choice: a.choice } : {}),
        ...(a.errors.length ? { errors: a.errors } : {}),
        ...(notes && a.note.trim() ? { note: a.note } : {}),
      });
  }
  return [...groups.values()];
}
