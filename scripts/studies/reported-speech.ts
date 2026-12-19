import type { ControlledCase } from "./coverage-delta.ts";

const names = [
  "Alma Jenkins",
  "Petra Docker",
  "Raymond Shell",
  "Yuki Edge",
  "Elena Echo",
  "Kevin Swift",
  "Diana Rust",
  "Maya Oracle",
  "Olivia Spring",
  "Idris Signal",
  "Daniel Stone",
  "Ana Cloud",
  "Devon Price",
  "Pauline West",
  "Ben Walker",
  "Julia Grant",
  "Nina Case",
  "Sara Field",
  "Jack Read",
  "Ida Admin",
  "John Powers",
  "Liam Fox",
  "Lena Page",
  "Omar Lane",
];

const messages = {
  personal: [
    "I spoke to @ about a refund.",
    "I spoke with @ on the telephone.",
    "We talked to @ before lunch.",
    "She talked with @ yesterday.",
    "I'll speak to @ tomorrow.",
    "Can I talk with @?",
    "I told @ about their appointment.",
    "Please tell @ to phone their mother.",
    "We told @ to bring their passport.",
    "Could you tell @ that their cab has arrived?",
    "The receptionist spoke to @ in person.",
    "I talked to @ after their interview.",
  ],
  technical: [
    "The worker cannot talk to @ after a restart.",
    "Both servers speak to @ today through a proxy.",
    "The test client spoke to @ before it timed out.",
    "The service talked with @ yesterday over TCP.",
    "Can this plugin talk to @?",
    "The application is unable to speak with @.",
    "I told @ to ignore this path in the build.",
    "Tell @ to invalidate the cache automatically.",
    "The installer told @ to start in safe mode.",
    "You can tell @ about the new proxy using an environment variable.",
    "The daemon talked to @ after DNS recovered.",
    "The test harness can talk with @ again.",
  ],
  ambiguous: [
    "We need to talk to @.",
    "I spoke with @ yesterday.",
    "I told @ to try again.",
    "Can you tell @ about this?",
    "They talked to @ before merging.",
    "Does it help to speak with @?",
  ],
};

export type SpeechRole = keyof typeof messages;

export const reportedSpeech = (role: SpeechRole): ControlledCase[] => {
  const rows: ControlledCase[] = [];
  for (const [index, name] of names.entries()) {
    const word = name.split(" ")[1]!;
    for (const [layout, template] of messages[role].entries()) {
      const phrase = template.replace("@", word);
      for (const first of [true, false]) {
        for (const shared of [true, false]) {
          const declared = shared ? name : names[(index + 7) % names.length]!;
          const field = 'full_name="' + declared + '"';
          const input = first ? field + "\n" + phrase : phrase + "\n" + field;
          const start = input.indexOf(field) + 'full_name="'.length;
          const target = input.indexOf(phrase) + template.indexOf("@");
          const mention = { start: target, end: target + word.length };
          const gold = [{ start, end: start + declared.length, type: "person" }];
          if (role === "personal") gold.push({ ...mention, type: "person" });
          rows.push({
            id: [role, index, layout, first ? "before" : "after", shared ? "same" : "rotated"].join(
              "/",
            ),
            input,
            format: role,
            gold: gold.sort((a, b) => a.start - b.start),
            controls: role === "personal" ? [] : [mention],
          });
        }
      }
    }
  }
  return rows;
};
