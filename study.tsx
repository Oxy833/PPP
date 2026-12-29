import { useLayoutEffect, useState, useRef } from "react";
import { X } from "lucide-react";

const sheets = {
  physics: { title: "Physics", pages: 8 },
  maths: { title: "Maths", pages: 4 },
  further: { title: "Further Maths", pages: 16 },
};
export function sheetFor(subject: string) {
  const name = subject.trim().toLowerCase();
  if (name === "physics") return "physics";
  if (/^further math(s|ematics)?$/.test(name)) return "further";
  if (/^math(s|ematics)?$/.test(name)) return "maths";
}

export function FormulaSheet({
  name,
  close,
}: {
  name: keyof typeof sheets;
  close: () => void;
}) {
  const sheet = sheets[name];
  const pages = useRef<HTMLDivElement>(null);
  const position = "sheetPosition-" + name;
  const [zoom, setZoom] = useState(Number(localStorage.sheetZoom) || 100);
  useLayoutEffect(() => {
    const panel = pages.current!;
    panel.scrollTop = Number(localStorage[position] || 0) * panel.scrollHeight;
  }, [position, zoom]);
  function resize(width: number) {
    const limit =
      window.innerWidth -
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--rail"),
      ) -
      360;
    const size = Math.max(220, Math.min(limit, width));
    document.documentElement.style.setProperty("--sheet", size + "px");
    localStorage.sheetWidth = String(size);
  }
  useLayoutEffect(() => {
    if (localStorage.sheetWidth) resize(Number(localStorage.sheetWidth));
  }, []);
  return (
    <section className="formula" aria-label="Formula sheet">
      <div
        role="separator"
        tabIndex={0}
        aria-label="Resize formula sheet"
        aria-orientation="vertical"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            resize(window.innerWidth - e.clientX);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            resize(
              e.currentTarget.parentElement!.offsetWidth +
                (e.key === "ArrowLeft" ? 24 : -24),
            );
          }
        }}
      />
      <header>
        <strong>OCR {sheet.title}</strong>
        <select
          className="push"
          aria-label="Sheet zoom"
          value={zoom}
          onChange={(e) => {
            localStorage.sheetZoom = e.target.value;
            setZoom(+e.target.value);
          }}
        >
          {[100, 125, 150, 200].map((z) => (
            <option key={z} value={z}>
              {z}%
            </option>
          ))}
        </select>
        <button aria-label="Close formula sheet" onClick={close}>
          <X />
        </button>
      </header>
      <div
        ref={pages}
        className="pages"
        onScroll={(e) => {
          const el = e.currentTarget;
          localStorage[position] = String(el.scrollTop / el.scrollHeight);
        }}
      >
        {Array.from({ length: sheet.pages }, (_, i) => (
          <img
            key={i}
            style={{
              width: zoom + "%",
              aspectRatio: name === "further" ? "1560/2176" : "1489/2105",
            }}
            src={"./sheets/" + name + "/" + (i + 1) + ".png"}
            alt={sheet.title + " formula sheet page " + (i + 1)}
          />
        ))}
      </div>
    </section>
  );
}

export function QuestionTime({
  index,
  running,
}: {
  index: number;
  running: boolean;
}) {
  const elapsed = useRef<number[]>([]);
  const [seconds, setSeconds] = useState(0);
  useLayoutEffect(() => {
    const previous = elapsed.current[index] || 0;
    setSeconds(Math.floor(previous / 1000));
    if (!running) return;
    const start = performance.now();
    const total = () => previous + performance.now() - start;
    const timer = setInterval(
      () => setSeconds(Math.floor(total() / 1000)),
      250,
    );
    return () => {
      clearInterval(timer);
      elapsed.current[index] = total();
    };
  }, [index, running]);
  return (
    <span className="badge">
      Time taken {Math.floor(seconds / 60)}:
      {String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
