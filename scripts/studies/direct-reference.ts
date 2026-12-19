import type { PrecisionCase } from "./precision.ts";

const names = {
  explore: [
    "Will Turner",
    "May Green",
    "Grace King",
    "Rose Wood",
    "June Hunter",
    "Joy Carter",
    "Chase Field",
    "Robin Day",
    "April Walker",
    "Grant Page",
    "Summer Fox",
    "Mark Baker",
    "Niko Silva",
    "Nina Branch",
    "Dina Reading",
    "Ola Nowak",
    "Asha Patel",
    "Eli Rice",
    "Yuri West",
    "Tara Vale",
    "Sam Ward",
    "Jean Powers",
    "Drew Stone",
    "Hope Banks",
  ],
  transfer: [
    "Bill Cook",
    "Faith Miller",
    "Miles White",
    "Frank Hill",
    "Dean Price",
    "Dawn Smith",
    "Ray Black",
    "Lee Hall",
    "Pat Cross",
    "Olive Park",
    "Holly North",
    "Jack Ford",
    "Zofia Kowal",
    "Mina Dubois",
    "Nadia Walsh",
    "Yara Hart",
    "Kara Bloom",
    "Leon Lane",
    "Clara Schneider",
    "Ali Malik",
    "Vera Walker",
    "Oscar Reed",
    "Iris Cole",
    "Rosa Grey",
  ],
};

const mentions = {
  explore: [
    "Hello @, can you check this?",
    "Thanks, @!",
    "Please ask @ about this.",
    "Can you contact @?",
    "Assigned to @.",
    "I spoke with @ yesterday.",
    "Waiting for @ to respond.",
    "[11:23] @: I'll check.",
  ],
  transfer: [
    "Hi @! Is this fixed?",
    "Thank you @.",
    "I'll ask @ to follow up.",
    "Please notify @ before merging.",
    "Routed to @ for approval.",
    "We heard from @ again.",
    "Did @ send the logs?",
    "09:15:03 @: investigating.",
  ],
};
const controls = [
  'button="@"',
  'test("@" , () => {});',
  "Status: @",
  "<option>@</option>",
  "WARN retry task=@",
  '{"feature":"@"}',
  "git switch @",
  "const @ = 3;",
];
const gaps = [
  "\n",
  "\r\n\r\n--- quoted reply ---\r\n",
  "\n" +
    Array.from(
      { length: 24 },
      (_, i) => "DEBUG fetch batch=" + i + " status=200 elapsed=" + (67 + i) + "ms",
    ).join("\n") +
    "\n",
];

type Split = keyof typeof names;
interface Reference {
  id: string;
  declared: string;
  word: string;
  template: string;
  gap: string;
  first: boolean;
  technical: boolean;
}
const render = ({
  id,
  declared,
  word,
  template,
  gap,
  first,
  technical,
}: Reference): PrecisionCase => {
  const field = 'full_name="' + declared + '"';
  const phrase = template.replace("@", word);
  const input = first ? field + gap + phrase : phrase + gap + field;
  const nameStart = (first ? 0 : phrase.length + gap.length) + 'full_name="'.length;
  const start = (first ? field.length + gap.length : 0) + template.indexOf("@");
  const mark = { start, end: start + word.length };
  const gold = [{ start: nameStart, end: nameStart + declared.length, type: "person" }];
  const controls = [];
  if (technical) controls.push(mark);
  else gold.push({ ...mark, type: "person" });
  gold.sort((a, b) => a.start - b.start);
  return { id, input, format: technical ? "technical" : "person", gold, controls };
};

const group = (split: Split, index: number, full: string) => {
  const rows: PrecisionCase[] = [];
  const templates = [...mentions[split], ...controls];
  for (const [layout, template] of templates.entries()) {
    const technical = layout >= mentions[split].length;
    for (const [position, word] of full.split(" ").entries()) {
      for (const [distance, gap] of gaps.entries()) {
        for (const first of [true, false]) {
          for (const [arm, declared] of [
            full,
            names[split][(index + 11) % names[split].length]!,
          ].entries()) {
            const id = [split, index, layout, position, distance, Number(first), arm].join("/");
            rows.push(render({ id, declared, word, template, gap, first, technical }));
          }
        }
      }
    }
  }
  return rows;
};

// The isolated name always denotes a person in the dialogue, including
// when that person's full name is absent and another individual is named.
export const directReferences = (split: Split) =>
  names[split].flatMap((full, index) => group(split, index, full));

// A cue can introduce a month, service, UI command or field. These tests
// deliberately put a matching person in the same paste.
const distractors: [string, string, string[]][] = [
  [
    "May Green",
    "May",
    [
      "Waiting for @ to end.",
      "We asked for @ off.",
      "Please contact @ Support.",
      "Assigned to @ 2026.",
    ],
  ],
  [
    "Grant Page",
    "Grant",
    [
      "Please ask @ Access to retry.",
      "Click 'Contact @ Admin'.",
      "button: @ access",
      "Waiting for @ Privileges to appear.",
    ],
  ],
  [
    "Mark Baker",
    "Mark",
    [
      "Please call @ as Read.",
      "Waiting for @ Complete to render.",
      "Assigned to @ as Spam.",
      "Notify @ All after login.",
    ],
  ],
  [
    "Jean Powers",
    "Powers",
    ["Please contact @ & Co.", "Ask @ Inc. for pricing.", "Assigned to @ Ltd.", "Email @ Group."],
  ],
  [
    "Robin Day",
    "Day",
    ["Assigned to @ Shift.", "Waiting for @ 2.", "Please notify @ Operations.", "Call @ One next."],
  ],
  [
    "Rita Ruby",
    "Ruby",
    [
      "Call @ from Python.",
      "Waiting for @ to start.",
      "Can we call @ here?",
      "Please ask @ for its version.",
    ],
  ],
  [
    "Miles Jenkins",
    "Jenkins",
    [
      "Can you ask @ to redeploy?",
      "Please notify @ before merging.",
      "I'll ping @ again.",
      "Thanks, @! Build passed.",
    ],
  ],
  [
    "Ada Admin",
    "Admin",
    [
      "Contact @ for access.",
      "Notify @ about changes.",
      "Assigned to @.",
      "Please ask @ to unlock the account.",
    ],
  ],
  [
    "Rosa West",
    "West",
    [
      "Assigned to @.",
      "Please contact @ Coast.",
      "Waiting for @ to respond.",
      "Ask @ Hub to restart.",
    ],
  ],
  [
    "Clara Field",
    "Field",
    [
      "Contact @ is missing.",
      "Call @ is required.",
      "Please contact @ Service.",
      "Assigned to @ Sales.",
    ],
  ],
  [
    "Eli Price",
    "Price",
    [
      "[11:23] @: 35 PLN",
      "Waiting for @ to update.",
      "Assigned to @ Tracker.",
      "Please contact @ Support.",
    ],
  ],
  [
    "Oscar Ray",
    "Ray",
    [
      "[11:23] @: execution failed",
      "Waiting for @ to start.",
      "Call @ to submit a job.",
      "Ask @ Serve to deploy.",
    ],
  ],
];

export const directDistractors = (reversed = false) =>
  distractors.flatMap(([declared, word, phrases], index) =>
    phrases.flatMap((template, layout) =>
      gaps.flatMap((gap, distance) =>
        [true, false].map((first) => {
          const id = [
            reversed ? "swapped" : "distractors",
            index,
            layout,
            0,
            distance,
            Number(first),
            0,
          ].join("/");
          return render({
            id,
            declared: reversed ? declared.split(" ").reverse().join(" ") : declared,
            word,
            template,
            gap,
            first,
            technical: true,
          });
        }),
      ),
    ),
  );
