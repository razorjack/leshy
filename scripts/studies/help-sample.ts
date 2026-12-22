/// <reference types="node" />
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { en, en_AU, en_AU_ocker, en_GH, en_HK, en_IN, en_NG, en_ZA } from "@faker-js/faker";
import { digest } from "../climb/score.ts";

const programs =
  "rg fd jq bat tar xz bzip2 sort cut diff ffmpeg sqlite3 zip rsync zstd cmake perl vim nano clang grep find xargs strings file".split(
    " ",
  );
export const names = [
  ...new Set(
    [en, en_AU, en_AU_ocker, en_GH, en_HK, en_IN, en_NG, en_ZA]
      .flatMap((locale) => locale.person?.last_name?.generic ?? [])
      .filter((n) => /^[A-Z][a-z]{2,}$/.test(n)),
  ),
].sort();
export const tokens = (value: string) => new Set(value.toLowerCase().match(/[a-z]+/gu) ?? []);
export interface Message {
  program: string;
  name: string;
  line: string;
}
const select = (program: string) => {
  const args = program === "ffmpeg" ? ["-hide_banner", "-h"] : ["--help"];
  const response = spawnSync(program, args, {
    encoding: "utf8",
    timeout: 5000,
    env: {
      PATH: process.env.PATH,
      LANG: "C",
      LC_ALL: "C",
      TERM: "dumb",
      NO_COLOR: "1",
      RUSTUP_NO_UPDATE_CHECK: "1",
    },
  });
  assert(!response.error);
  const lines = [
    ...new Set(
      (response.stdout + "\n" + response.stderr)
        .split("\n")
        .map((line) => line.trim())
        .filter(
          (line) =>
            line.length >= 20 &&
            line.length <= 120 &&
            /^[ -~]+$/.test(line) &&
            !line.includes("/Users/"),
        ),
    ),
  ];
  const found = new Map<string, string[]>();
  for (const line of lines) {
    const words = tokens(line);
    const hits = names.filter((name) => words.has(name.toLowerCase()));
    if (hits.length !== 1) continue;
    const name = hits[0]!;
    const group = found.get(name) ?? [];
    group.push(line);
    found.set(name, group);
  }
  const messages: Message[] = [];
  for (const [name, group] of found) {
    const order = (s: string) => digest([program, name, s]);
    group.sort((a, b) => order(a).localeCompare(order(b)));
    for (const line of group.slice(0, 2)) messages.push({ program, name, line });
  }
  return {
    program,
    lines: lines.length,
    hits: [...found.values()].reduce((s, g) => s + g.length, 0),
    messages,
  };
};
if (import.meta.main) {
  const selected = programs.map(select);
  const counts = selected.map(({ program, lines, hits, messages }) => ({
    program,
    lines,
    hits,
    selected: messages.length,
  }));
  const messages = selected.flatMap((s) => s.messages);
  console.log(JSON.stringify({ dictionary: digest(names), counts, messages }, null, 2));
}

export const chooseDecoy = ({ name, line, program }: Message) => {
  const options = names.filter((n) => n.length === name.length && n !== name);
  const hash = (candidate: string) => digest([program, line, candidate]);
  options.sort((a, b) => hash(a).localeCompare(hash(b)));
  return options[0]!;
};
