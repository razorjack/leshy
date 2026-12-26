import { LINKS } from "./site.ts";

const first = "1cfea3ae2ba2a4ffcde96f1b1779c6f7268e3dfe";
const matched = "2554a0e8d02a4486f0e02a0757dff10cf12a7808";
const followUp = "445250db956046a49556c7fc57c58d52c26ef0dc";
const reviewed = "17048c9b4f30849cf43189ab71c4b129bfe7f9fa";

const revision = (commit: string, version: string, date: string, change: string) => ({
  commit,
  version,
  date,
  revised: new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date)),
  change,
});

type Revision = ReturnType<typeof revision>;

interface Study {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  data: string;
  reproduction: string;
  history: [Revision, ...Revision[]];
}

const study = <const Slug extends string>(info: Study & { slug: Slug }) => {
  const history = info.history.map((item) => {
    const evidence = `${LINKS.repository}/blob/${item.commit}/docs/research/`;
    return { ...item, evidence, source: `${evidence}drafts/${info.slug}.md` };
  });
  const current = history[0]!;
  return {
    ...info,
    history,
    current,
    href: LINKS.research + info.slug + "/",
    data: current.evidence + info.data,
    reproduction: info.reproduction.startsWith("#")
      ? info.reproduction
      : current.evidence + info.reproduction,
  };
};

export const studies = [
  study({
    slug: "unique-pseudonym",
    title: "When a Unique Pseudonym Points to the Wrong Operator",
    summary:
      "Wera appeared as Braxton in an earlier log. In a second file, the only Braxton was Ines. We traced how reversing two lines can change who gets a name, even when Leshy replaces every name in the file.",
    minutes: 13,
    data: "linkage/guide.md",
    reproduction: "#reproducing-the-results",
    history: [
      revision(
        "4f3617d17774d3281be88e817ebfec29993abd53",
        "0.2",
        "2026-12-26",
        "Corrects the number of groups with tied names, reports false links under a second salt and traces 56 changed choices to one operator.",
      ),
      revision(
        "52b144446e5e359be891ded722d47a76ec604dce",
        "0.1",
        "2026-12-25",
        "First draft examining how a recipient matches names across files and when a repeated name helps identify an earlier action.",
      ),
    ],
  }),
  study({
    slug: "false-positives",
    title: "When Removing a False Positive Exposes Sensitive Data",
    summary:
      "A developer clicks Keep to restore “Ivy Bridge”, the name of a CPU profile. On another line, a chat handle reappears. We traced the connection and tested whether we could keep the correction while protecting the handle.",
    minutes: 16,
    data: "transfer/corrections.md",
    reproduction: "transfer/README.md#reproduce-the-tables",
    history: [
      revision(
        reviewed,
        "0.4",
        "2026-12-23",
        "Clarifies which interventions changed the evidence used to find repeated names and distinguishes the selected text from changes elsewhere.",
      ),
      revision(
        followUp,
        "0.3",
        "2026-12-23",
        "Checks Keep in Desktop, compares entire output lines and examines when two people can acquire the same displayed name.",
      ),
      revision(
        matched,
        "0.2",
        "2026-12-22",
        "Compares deleting a prediction and clicking Keep on the same eligible examples.",
      ),
      revision(
        first,
        "0.1",
        "2026-12-22",
        "First draft describing the correction, independent cases and the experiment that restored the original evidence.",
      ),
    ],
  }),
  study({
    slug: "terminal-styling",
    title: "Identical Terminal Styling, Different Protection",
    summary:
      "Two invoice logs look identical in a terminal. Swapping the order of bold and magenta on the first line made Leshy replace a name on the next line with a street address. We followed the changes through to the programs reading the output.",
    minutes: 15,
    data: "transfer/terminal.md",
    reproduction: "transfer/README.md#reproduce-the-tables",
    history: [
      revision(
        reviewed,
        "0.4",
        "2026-12-23",
        "Tracks which JSON records became readable and which stopped parsing when the model received plain text.",
      ),
      revision(
        followUp,
        "0.3",
        "2026-12-23",
        "Tests individual highlights, checks the invoice in Desktop and examines how the replacement salt affects terminal commands.",
      ),
      revision(
        matched,
        "0.2",
        "2026-12-22",
        "Separates newly exposed names from names that gained coverage and examines the last word of each name.",
      ),
      revision(
        first,
        "0.1",
        "2026-12-22",
        "First draft covering the invoice, terminal formatting and what happens when other programs read the scrubbed output.",
      ),
    ],
  }),
  study({
    slug: "model-ranking",
    title: "Does the Best Model Stay the Best After Engineering the Pipeline?",
    summary:
      "Leshy replaced “mute Benji” and left the surname “Cairn” exposed. We replayed the same GLiNER scores with a corrected word lookup and checked how often GLiNER and Nym missed names or changed technical text.",
    minutes: 25,
    data: "coordinates/README.md",
    reproduction: "#reproducibility",
    history: [
      revision(
        "6d7c4724416d39fae763c4ea3837a9c114f70c6e",
        "0.2",
        "2026-12-22",
        "Identifies the lookup used in Desktop v0.9.1, separates the original prediction from the later replay and adds a figure comparing missed names at different alarm counts.",
      ),
      revision(
        "d0a5c1a69281405527441b503dadb34edfc4ced7",
        "0.1",
        "2026-12-22",
        "First draft covering the two incident panels, the corrected word lookup and the effect of limiting false alarms.",
      ),
    ],
  }),
];

export type Article = (typeof studies)[number];
