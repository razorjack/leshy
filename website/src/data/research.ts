import { LINKS } from "./site.ts";

const revision = "d0a5c1a69281405527441b503dadb34edfc4ced7";
const repository = LINKS.repository + "/blob/" + revision + "/";
export const evidence = repository + "docs/research/";

export const ranking = {
  title: "Does the Best Model Stay the Best After Engineering the Pipeline?",
  href: LINKS.research + "model-ranking/",
  source: evidence + "drafts/model-ranking.md",
  summary:
    "Leshy replaced “mute Benji” and left the surname “Cairn” exposed. Correcting that one-word shift changed how GLiNER X-Small ranked against Nym Small in one of our tests.",
  version: "0.1",
  date: "2026-12-22",
  revised: "22 Dec 2026",
  minutes: 25,
};

export const upcoming = [
  {
    title: "Identical Terminal Styling, Different Protection",
    description:
      "A terminal can apply bold and magenta in either order. The text looks identical, yet the order of those commands on a technical term can change how much of a nearby name Leshy hides.",
    status: "Experiments complete",
    notes: evidence + "style-order/README.md",
  },
  {
    title: "When Removing a False Positive Exposes Sensitive Data",
    description:
      "A log mentions a “Max Power” button and a person named Max Power. Why can removing a false match on the button leave a name exposed on another line?",
    status: "Independent replication planned",
    notes: evidence + "repeat-evidence/README.md",
  },
];
