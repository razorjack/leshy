import { digest } from "../climb/score.ts";
import type { PrecisionCase } from "./precision.ts";

const layouts = {
  explore: {
    summary: "commit @\nMerge pull request #42 from feature/checkout",
    refs: "commit @ (HEAD -> main, origin/main)\n",
    raw: "tree @\nparent %\n",
    patch: "diff --git a/lib.ts b/lib.ts\nindex @..% 100644\n--- a/lib.ts\n+++ b/lib.ts",
    ci: "GIT_COMMIT=@\nCI_JOB_ID=829",
    log: "commit @\nAuthor: $ <&>\nDate:   Fri Jul 10 12:48:22 2026 +0200",
    blame: "@ lib.ts ($ 2026-07-10 12:48:22 +0200 11) return true",
    object: "tree @\nparent %\nauthor $ <&> 1736280000 +0100",
    different: "commit @\napi_key=!",
    same: "commit !\napi_key=!",
    credential: "Authorization: Bearer !",
    caption: "commit @\n\n    password: !",
  },
  confirm: {
    summary: "commit @\r\n\r\n    Update dependencies",
    refs: "commit @ (tag: v1.3.8, release)\r\n",
    raw: "tree %\nparent @\nparent %\n",
    patch: "diff --git a/app.rb b/app.rb\nindex %..@ 100755\n--- a/app.rb\n+++ b/app.rb",
    ci: "CI_COMMIT_SHA=@\r\nCI_PIPELINE_ID=7143",
    log: "commit @\r\nCommitter: $ <&>\r\n",
    blame: "^@ ($ 2024-02-01 09:00:00 -0700  7) end",
    object: "tree %\ncommitter $ <&> 1677715200 -0800",
    different: "parent %\naccess_token=!",
    same: "token=!\r\ncommit !",
    credential: 'config = {"password":"!"}',
    caption: "commit @\r\n\r\n    secret=!",
  },
};
type Split = keyof typeof layouts;
const names = {
  explore: ["Zoë Chan", "Jan Lis", "Marta Stone", "René Wahl", "Erin Wu", "Ada North"],
  confirm: ["Milo King", "Asha Roy", "María Cruz", "Paweł Kot", "Eve Ng", "Noël Petit"],
};

const render = (split: Split, index: number, width: number) => {
  const id = [split, index, width].join("/");
  const hash = (key: string) => digest([id, key]).slice(0, width);
  const fields = {
    "@": [hash("revision"), "control"],
    "%": [hash("parent"), "control"],
    $: [names[split][index % names[split].length]!, "person"],
    "&": ["dev" + index + "@example.test", "email"],
    "!": [hash("credential"), "token"],
  } as const;
  const rows: PrecisionCase[] = [];
  for (const [format, layout] of Object.entries(layouts[split])) {
    const row: PrecisionCase = { id: id + "/" + format, format, input: "", gold: [], controls: [] };
    for (const token of layout.split(/([@%$&!])/)) {
      if (!Object.hasOwn(fields, token)) {
        row.input += token;
        continue;
      }
      const [value, type] = fields[token as keyof typeof fields];
      const start = row.input.length;
      row.input += value;
      const end = row.input.length;
      if (type === "control") row.controls.push({ start, end });
      else row.gold.push({ start, end, type });
    }
    rows.push(row);
  }
  return rows;
};

export const revisionCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (let index = 0; index < 144; index++)
    for (const width of [40, 64]) rows.push(...render(split, index, width));
  return rows;
};
