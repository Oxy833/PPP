import { createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";
import type { Root, Element, ElementContent } from "hast";

const definitions: Record<string, string> = {
  derivative:
    "How quickly a quantity changes. On a curve this is the slope at a point.",
  antiderivative:
    "A function that gives the original function when differentiated. For example, x² is an antiderivative of 2x.",
  "chain rule":
    "To differentiate a function inside another, differentiate the outside, keep the inside in place, then multiply by the derivative of the inside.",
  "power rule":
    "To differentiate x raised to a power, bring the power down in front and reduce the exponent by one.",
  "integration power rule":
    "To integrate a power of x, add one to the exponent and divide by that new exponent. This works unless the original exponent is −1.",
  "definite integral":
    "The signed area between a curve and the horizontal axis between two limits. Areas below the axis count negatively.",
  "fundamental theorem of calculus":
    "A rule connecting integration and differentiation. Evaluate an antiderivative at the upper limit and subtract its value at the lower limit.",
  momentum: "A measure of motion found by multiplying mass by velocity.",
  velocity: "Speed with a direction, such as 5 m/s east.",
  vector: "A quantity that has both size and direction.",
  displacement:
    "The change in position from start to finish, including direction.",
  acceleration: "The change in velocity per second.",
  "SUVAT equations":
    "Equations linking displacement, initial and final velocities, acceleration and time when acceleration is constant.",
  permeability: "How easily substances can pass through a barrier.",
  phospholipids:
    "Fat-like molecules with a water-loving head and water-repelling tails. They form two layers in cell membranes.",
  "fluid mosaic model":
    "A description of the cell membrane as a moving double layer of phospholipids with proteins scattered through it.",
  denaturation:
    "A change in a protein’s shape that can stop it working properly.",
  "kinetic energy": "Energy an object or particle has because it is moving.",
  "molar mass":
    "The mass of one mole of a substance, usually in grams per mole.",
  moles:
    "Units for counting particles. One mole contains about 6.02 × 10²³ particles.",
  "significant figures":
    "Digits that show the precision of a number, counted from the first nonzero digit.",
  "active transport":
    "Movement across a membrane against a gradient using energy.",
  ATP: "A molecule that provides energy for processes in cells.",
  "concentration gradient":
    "A difference in how concentrated a substance is between two places.",
  diffusion: "Net movement of particles from higher to lower concentration.",
  osmosis:
    "Net movement of water across a partially permeable membrane from higher to lower water potential.",
  frequency: "The number of complete cycles per second.",
  wavelength:
    "The distance between equivalent points on adjacent waves, such as two neighbouring peaks.",
};
definitions["anti-derivative"] = definitions.antiderivative;
definitions.denature = definitions.denaturation;
export const Glossary = createContext<Record<string, string> | null>(null);
export function useTerms() {
  const terms = useContext(Glossary);
  if (!terms) return function disabled() {};
  const entries = Object.entries({ ...definitions, ...terms });
  const dict = new Map(
    entries.map(([term, value]) => [term.toLowerCase(), value]),
  );
  const pattern = new RegExp(
    "(?<![\\p{L}\\p{N}])(" +
      [...dict.keys()]
        .sort((a, b) => b.length - a.length)
        .map((x) =>
          x.replace(
            /[^a-zA-Z0-9 ]/gu,
            (c) => "\\u{" + c.codePointAt(0)!.toString(16) + "}",
          ),
        )
        .join("|") +
      ")(?![\\p{L}\\p{N}])",
    "giu",
  );
  return function plugin() {
    return (tree: Root) => {
      function visit(node: Root | Element) {
        if (
          node.type === "element" &&
          ["code", "pre", "math", "svg"].includes(node.tagName)
        )
          return;
        const result: ElementContent[] = [];
        for (const child of node.children) {
          if (child.type === "text") {
            for (const [i, value] of child.value.split(pattern).entries()) {
              if (i % 2)
                result.push({
                  type: "element",
                  tagName: "abbr",
                  properties: { title: dict.get(value.toLowerCase()) },
                  children: [{ type: "text", value }],
                });
              else if (value) result.push({ type: "text", value });
            }
          } else if (child.type === "element") {
            visit(child);
            result.push(child);
          }
        }
        node.children = result;
      }
      visit(tree);
    };
  };
}
export function Term({ title, children }: React.ComponentProps<"abbr">) {
  const [pos, place] = useState<DOMRect>();
  function show(e: React.SyntheticEvent<HTMLElement>) {
    place(e.currentTarget.getBoundingClientRect());
  }
  return (
    <abbr
      tabIndex={0}
      aria-label={children + " — " + title}
      onFocus={show}
      onBlur={() => place(undefined)}
      onMouseEnter={show}
      onMouseLeave={() => place(undefined)}
      onKeyDown={(e) => {
        if (e.key === "Escape") place(undefined);
      }}
    >
      {children}
      {pos &&
        createPortal(
          <span
            role="tooltip"
            style={{
              left: Math.max(12, Math.min(innerWidth - 312, pos.left)),
              ...(pos.top > innerHeight / 2
                ? { bottom: innerHeight - pos.top + 8 }
                : { top: pos.bottom + 8 }),
            }}
          >
            {title}
          </span>,
          document.body,
        )}
    </abbr>
  );
}
