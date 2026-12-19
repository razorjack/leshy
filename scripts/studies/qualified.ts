import type { PrecisionCase } from "./precision.ts";

const layouts = {
  explore: {
    job: "Performing $K::DispatchJob (Job ID: 12-#) from Async(default)$tail",
    worker: "Enqueued $K::Batch::RetryJob (Job ID: 098-#)$tail",
    cast: "SELECT $k::text, id FROM directory WHERE id = #$tail",
    projection: "SELECT id, u.$k::varchar(42) AS label FROM users u LIMIT #$tail",
    select: "select count($k::integer) from entries where seq = #$tail",
    rust: "let item = $k::lookup(#);$tail",
    cpp: "return $K::Factory::create(#);$tail",
    call: "$K::Dispatcher.call($arg)",
    named: "$K::SendJob.perform_later($arg, id: #)",
    chained: "$K::Account::Update.new($arg).save!",
    function: "$k::persist($arg);",
    method: "trace: $K::Loader.run($arg, mode: :dry)",
  },
  confirm: {
    completed: "Performed $K::PurgeJob (Job ID: 53-#) in 4ms$tail",
    nested: "[ActiveJob] Performing $K::Digest::NotifyJob (Job ID: 8-#) from Sidekiq(mail)$tail",
    query: "select DISTINCT $k::varchar from contacts limit #$tail",
    predicate: "UPDATE clients SET changed = true WHERE $k::bigint = #$tail",
    returning: "INSERT INTO users (id) VALUES (#) RETURNING $k::text$tail",
    module: "let result = db::$k::fetch(#)?;$tail",
    static: "auto value = $K::Parser::read(#);$tail",
    init: "handler = $K::Handler.new($arg)",
    enqueue: "$K::ExportJob.perform_now($arg, queue: :default)",
    dispatch: "$K::Async::Mirror.call($arg).result",
    invoke: "$k::validate($arg, true);",
    invokeClass: "[sync] $K::Factory.create($arg, retries: #)",
  },
};

type Split = keyof typeof layouts;
const labels = {
  explore: [
    "Mail",
    "Email",
    "User",
    "Name",
    "Phone",
    "Address",
    "City",
    "Token",
    "Auth",
    "Account",
  ],
  confirm: [
    "Contact",
    "Sender",
    "Password",
    "Login",
    "Username",
    "Secret",
    "Street",
    "Recipient",
    "Company",
    "Mobile",
  ],
};
const fields = [
  ["full_name", "person", "Inez Campos", "Tomasz Mazur"],
  ["username", "username", "river_rose", "sky_robin"],
  ["phone", "phone", "3176021", "7221359"],
  ["city", "address", "Gdynia", "Bremen"],
  ["company", "org", "Autumn Valley", "Mint Works"],
  ["token", "token", "mint7k28", "reef9h35"],
  ["email", "email", "r.lake@post.test", "ivy@leaf.test"],
  ["password", "password", "plum7mix", "cove3zip"],
] as const;

const variants = (field: (typeof fields)[number], split: Split) => {
  const [key, type] = field;
  const text = field[split === "explore" ? 2 : 3];
  return [
    { type, text, arg: key + ': "' + text + '"' },
    { type, text, arg: "id: 42, " + key + ': "' + text + '"' },
  ];
};

const render = (
  id: string,
  format: string,
  layout: string,
  arg?: ReturnType<typeof variants>[number],
) => {
  const code = layout.split(/\$(?:arg|tail)/)[0]!;
  const input = layout
    .replace("$arg", arg?.arg ?? "id: 42")
    .replace("$tail", arg ? "\nparams = { " + arg.arg + " }" : "");
  const end = code.endsWith("(") ? code.length - 1 : code.length;
  const row: PrecisionCase = { id, format, input, gold: [], controls: [{ start: 0, end }] };
  if (arg) {
    const start = input.lastIndexOf(arg.text);
    row.gold.push({ start, end: start + arg.text.length, type: arg.type });
  }
  return row;
};

// Move each sensitive argument behind an inert first argument without
// changing the operation. Non-call layouts keep the argument on its own line.
export const qualifiedCases = (split: Split, position?: "first" | "second") => {
  const rows: PrecisionCase[] = [];
  const args = [undefined, ...fields.flatMap((field) => variants(field, split))];
  for (const [format, template] of Object.entries(layouts[split])) {
    if (position && !template.includes("$arg")) continue;
    for (const label of labels[split]) {
      const qualified = template.replace("$K", label).replace("$k", label.toLowerCase());
      for (const [index, arg] of args.entries()) {
        if (position && !arg) continue;
        if (position === "first" && index % 2 === 0) continue;
        if (position === "second" && index % 2 === 1) continue;
        const id = [split, format, label, index].join("/");
        const layout = qualified.replace("#", "408");
        rows.push(render(id, format, layout, arg));
      }
    }
  }
  return rows;
};
