import type { PrecisionCase } from "./precision.ts";

type Split = "explore" | "confirm";

const people = {
  explore: [
    "Lucía Vera",
    "Adam Long",
    "Elias Brand",
    "Robin Job",
    "Léa Moore",
    "Ali Hassan",
    "Elena West",
    "Wendy Sass",
    "Kim Cook",
    "Ari Smart",
    "Jan Wojcik",
    "Isha Patel",
    "Sam Powers",
    "Emil Becker",
    "Mina Shen",
    "Żaneta Gaj",
  ],
  confirm: [
    "Malik Saad",
    "Ola Nilsen",
    "Élodie Noël",
    "Pavel Root",
    "Leila Khan",
    "João Caro",
    "Naomi Rose",
    "Leif Winter",
    "Anne Swift",
    "Viola Schwarz",
    "Mara Stone",
    "Marcel Hoff",
    "Li Wei",
    "Isla Cross",
    "Aiko Sato",
    "Ina Berger",
  ],
};
const companies = {
  explore: [
    "Cascade Systems",
    "Worker Bee Ltd",
    "Beacon and Finch",
    "Build Success GmbH",
    "Green Wave",
    "Canyon Labs",
    "Acorn Studio",
    "East Harbor LLC",
  ],
  confirm: [
    "Amber Woods",
    "Sable Works",
    "Alta Engineering",
    "Field Line Ltd",
    "Valley & Co",
    "Orange North",
    "Websocket Labs",
    "Foxtail GmbH",
  ],
};

const messages = {
  explore: {
    cargo: "   Compiling $lib v1.2.$n (/workspace/$lib)",
    maven: "[INFO] Building $lib 3.2.$n-SNAPSHOT\n[INFO] BUILD SUCCESS",
    gradle: "> Task :app:compileJava FAILED\nExecution failed for task ':app:compileJava'.",
    play: "PLAY RECAP **************\nlocal : ok=$n changed=0 unreachable=0 failed=0 skipped=1",
    queue: "Enqueued StoreJob (Job ID: 56fe-$n) to Async(default) with arguments: $n",
    broker: "Consumer group $lib-consumer rebalancing, generation $n",
    sass: "DEPRECATION WARNING: This will be removed in Dart Sass 3.0.$n.",
    socket: "bind() to 0.0.0.0:80 failed (98: Address already in use)",
    protocol:
      "WebSocket connection to 'wss://app.test/ws' failed: Error during WebSocket handshake: Unexpected response code: 400",
    mysql: "ERROR 1213 (40001): Deadlock found when trying to get lock; try restarting transaction",
    inventory: "AnsibleUndefinedVariable: Could not find variable in inventory or group_vars",
    trace: '{"name":"HTTP GET","kind":"SERVER","attributes":{"http.status_code":200}}',
    python:
      'Traceback (most recent call last):\n  File "job.py", line $n, in process\nKeyError: missing key',
    java: "java.lang.IllegalArgumentException: Invalid argument\n at org.example.Queue.add(Queue.java:$n)",
    kubectl:
      "Warning  FailedScheduling  $ns  default-scheduler  0/3 nodes are available: Insufficient cpu",
    git: "On branch main\nChanges not staged for commit:\n  modified: src/$lib.ts",
    tests: "Test Suites: 1 failed, 2 passed, 3 total\nTests: $n passed, $n total",
    docker: "Step 2/5 : RUN npm install\nSuccessfully built 0e5c$n",
    cache: "HTTP/1.1 304 Not Modified\nCache-Control: max-age=$n",
    database:
      'ERROR: duplicate key value violates unique constraint "items_pkey"\nDETAIL: Key (id)=($n) already exists.',
    scheduler: "Job $lib failed with exit code 1\nRetrying in $n seconds",
    auth: "Authentication failed: Permission denied (publickey).",
    system: "Failed to start $lib.service: Unit $lib.service not found.",
    agent: "Started by timer\nRunning as SYSTEM\nFinished: SUCCESS",
  },
  confirm: {
    rust: "    Checking $lib v2.$n.0-beta.1 (/src/libs/$lib)",
    install: "[INFO] Installing target/$lib.jar\r\n[INFO] BUILD FAILURE",
    task: "gradle > Task :server:compileKotlin UP-TO-DATE",
    recap: "PLAY RECAP *****************************\r\nrunner : ok=1 changed=1 failed=0",
    job: "[ActiveJob] Performing Reports::CleanupJob (Job ID: d88a-$n) from Sidekiq(low)",
    stream: "Consumer group $lib-producer rebalancing, generation $n",
    deprecated: "Warning: The legacy JS API is deprecated and will be removed in Dart Sass 2.$n.0.",
    port: "listen tcp :8080: bind: address already in use",
    ws: "Error during WebSocket handshake: Unexpected response code: 403",
    lock: "SQLSTATE[40001]: Serialization failure: 1213 Deadlock found when trying to get lock",
    ansible: "AnsibleError: Could not find variable in inventory or group_vars. Aborting.",
    span: '{"kind":"CLIENT","name":"HTTP POST","status":{"code":"ERROR"}}',
    traceback: '  File "sync.py", line $n, in send\nTypeError: expected a string',
    exception:
      "Caused by: java.lang.IllegalStateException: Already closed\n    at com.test.Sink.write(Sink.java:$n)",
    pod: "Normal Scheduled $nm default-scheduler Successfully assigned jobs/$lib to worker-1",
    merge: "Changes to be committed:\n  new file: lib/$lib.spec.ts",
    suite: "Tests run: $n, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 3 s",
    image: "Step 4/4 : COPY dist /app\nSuccessfully tagged $lib:latest",
    http: "HTTP/2 403 Forbidden\nContent-Type: application/json",
    postgres: 'ERROR: relation "$lib" does not exist at character $n',
    runner: "Process completed with exit code $n.",
    login: "Access denied: Invalid credentials",
    service: "Stopped $lib.service - Background queue worker.",
    ci: "Building in workspace /var/lib/jobs/$lib\nFinished: FAILURE",
  },
};

const wrap = (split: Split, message: string, serial: number) => {
  if (split === "explore")
    return [
      message + "\nseq=" + serial,
      "INFO " + message + " (try " + serial + ")",
      "Starting task " + serial + "\r\n" + message + "\r\nDone.",
      JSON.stringify({ level: "warn", message, seq: serial }),
    ];
  return [
    "  " + message + "\r\nref=" + serial,
    "[runner-" + serial + "] " + message,
    "WARN #" + serial + "\n" + message + "\nexit=1",
    JSON.stringify({ entry: { body: message, id: serial } }),
  ];
};

const surround = (split: Split) =>
  split === "explore"
    ? [
        "$message",
        '$message | reviewer="$person"',
        "From: $person\r\n$message",
        "$message ($person)",
        "$message\ncompany: $org",
        "$org → $message\nreported by $person",
      ]
    : [
        "$message",
        '$message; assignee="$person"',
        "Sender: $person\n$message",
        "$message / $person",
        '$message\r\nclient_org="$org"',
        "$person wrote:\n$message\ncustomer: $org",
      ];

const record = (
  id: string,
  message: string,
  layout: string,
  identity: { name: string; company: string },
) => {
  const row: PrecisionCase = { id, format: id.split("/")[1]!, input: "", gold: [], controls: [] };
  for (const part of layout.split(/(\$(?:message|person|org))/)) {
    const start = row.input.length;
    if (part === "$message") {
      row.input += message;
      row.controls.push({ start, end: row.input.length });
    } else if (part === "$person" || part === "$org") {
      row.input += part === "$person" ? identity.name : identity.company;
      row.gold.push({ start, end: row.input.length, type: part === "$person" ? "person" : "org" });
    } else row.input += part;
  }
  return row;
};

export const diagnosticCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  const packages = [
    "index-store",
    "queue-core",
    "search",
    "parser",
    "store-utils",
    "hyper",
    "cli-tool",
    "async_io",
  ];
  for (const [format, template] of Object.entries(messages[split])) {
    for (const [index, name] of people[split].entries()) {
      const serial = index + (split === "explore" ? 21 : 67);
      const company = companies[split][index % companies[split].length]!;
      const body = template
        .replaceAll("$lib", packages[index % packages.length]!)
        .replaceAll("$n", String(serial));
      for (const [style, message] of wrap(split, body, serial).entries()) {
        for (const [variant, layout] of surround(split).entries()) {
          const id = [split, format, index, style, variant].join("/");
          rows.push(record(id, message, layout, { name, company }));
        }
      }
    }
  }
  return rows;
};
