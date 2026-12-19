// Each column has a different intended role. The same template can
// describe a person, a business or a technical label.
const vocabulary = [
  ["Mina Rao", "Rose Banks", "Vera Grove LLC", "Queue Runner"],
  ["Omar Saleh", "Grace Moon", "Tern Works Ltd", "Browse Catalog"],
  ["Ewa Mazur", "Will Brown", "Vale Partners Inc", "Sync Engine"],
  ["Tara Moss", "Chase Fields", "Garnet Tech GmbH", "Release Stage"],
  ["Luca Neri", "Sandy White", "Lumen Goods LLC", "Load Report"],
  ["Aria Zhou", "June King", "Brisk Meadow Ltd", "Cache Worker"],
  ["Marek Lis", "Miles Young", "Orbit Press Inc", "Search Agent"],
  ["Eli Nguyen", "Olive Stone", "Sora Transport GmbH", "Storage Client"],
  ["Ravi Desai", "Summer Day", "Cobalt Labs LLC", "Build Monitor"],
  ["Hana Ito", "Hope Price", "Ivy Ridge Ltd", "Error Handler"],
  ["Lina Ortiz", "Art Powers", "Slate Finance Inc", "Service Account"],
  ["Nadia Khan", "Joy Black", "Larch Medical GmbH", "Clear History"],
  ["Niko Aalto", "Grant Cook", "Dahlia Systems LLC", "Reset Password"],
  ["Sofia Kim", "Drew Hunter", "Vivid Space Ltd", "Retry Payment"],
  ["Tomas Silva", "Robin Fox", "Gale Signal Inc", "Upload Manager"],
  ["Ada Kowal", "Dawn Waters", "North Rail GmbH", "Telemetry Hub"],
  ["Ivo Novak", "Cliff Green", "Brook Trading LLC", "Backup Scheduler"],
  ["Zara Patel", "Frank Baker", "Arbor Supply Ltd", "Create Account"],
  ["Ana Costa", "Iris Wolfe", "Prairie Ink Inc", "Request Router"],
  ["Dina Benali", "Dean Miller", "Lily Travel GmbH", "Print Document"],
  ["Kira Petrov", "Lee Lane", "Indigo Workshop LLC", "Network Proxy"],
  ["Ivan Kovac", "Faith Hillman", "Bright Planet Ltd", "Access Token"],
  ["Sara Vidal", "May Carter", "Mercury Systems Inc", "Payment Gateway"],
  ["Yuri Kato", "Ray Winter", "River Birch GmbH", "Job Processor"],
] as const;

const layouts = {
  field: 'actor="@"',
  nested: '{"detail":{"source":"@"},"result":"ok"}',
  data: 'id,entry,status\n31,"@",done',
  patch: '- previous: none\n+ current: "@"',
  call: 'registry.lookup("@", 309)',
  debug: '[12:34:11] DEBUG record="@" sent',
  exception: 'ReferenceError: cannot resolve "@"',
  chat: "[09:12] @: ready to retry.",
  handoff: "Assigned to @ for approval.",
  note: "Waiting for @ to respond.",
  table: "| Subject | Attempts |\n| @ | 3 |",
  quote: '> Updated by "@" yesterday',
  heading: "@\n-------------------\nStatus: closed",
  event: "09:22:05 [@] started",
  argument: 'worker --target "@" --check',
  label: '<option value="23">@</option>',
};

export const contextKeys = ["name", "user", "note", "text"];
export const contextValues = [
  "Alex Park",
  "Adam Bell",
  "Jack Long",
  "Paul West",
  "Open File",
  "Edit Form",
  "View Data",
  "Read Mail",
];

export const suffixes = contextKeys.flatMap((key) =>
  contextValues.map((value) => "\n" + key + '="' + value + '"'),
);

export const contextTargets = () =>
  vocabulary.flatMap((terms, index) =>
    terms.flatMap((term, role) =>
      Object.entries(layouts).map(([layout, template]) => {
        const input = template.replace("@", term);
        const start = template.indexOf("@");
        return {
          id: [index, role, layout].join("/"),
          role: ["person", "ambiguous", "business", "technical"][role]!,
          layout,
          input,
          start,
          end: start + term.length,
        };
      }),
    ),
  );

export type ContextTarget = ReturnType<typeof contextTargets>[number];
