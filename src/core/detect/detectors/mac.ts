import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

export const mac: StructuralDetector = {
  id: "mac",
  label: "MAC address",
  type: "mac",
  kind: "structural",
  enabled: true,
  match:
    /(?<![\w:.-])(?:(?:[0-9A-Fa-f]{2}([:-]))(?:[0-9A-Fa-f]{2}\1){4}[0-9A-Fa-f]{2}|(?=[\d.]*[A-Fa-f])[0-9A-Fa-f]{4}\.[0-9A-Fa-f]{4}\.[0-9A-Fa-f]{4})(?![\w:-]|\.\w)/g,
  keys: /^mac$|mac_?addr|^(?:bssid|hw_?addr|physical_?address|ether)$/i,
  generate: generators.mac,
};
