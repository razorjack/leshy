import type { CustomDetector, KeyDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
import { captures } from "./captures.ts";

// A coordinate pair pins a person to a doorstep. Bare decimals have no shape
// of their own, so only the key names them.
export const coordinates: KeyDetector = {
  id: "coordinates",
  label: "Coordinates",
  type: "geo",
  kind: "key",
  enabled: true,
  keys: /(?:^|_)(?:lat|latitude|lng|lon|long|longitude|lat_?l(?:ng|on)|gps|coords?|coordinates|geo(?:location)?|position|location|point)$/i,
  // A position or location is a place name or an offset unless it is a pair.
  accepts: (value, key) =>
    !/(?:gps|position|location|point)$/i.test(key) ||
    /^-?\d{1,3}\.\d{2,},\s*-?\d{1,3}\.\d{2,}$/.test(value),
  generate: generators.geo,
};

const PAIR = String.raw`(-?\d{1,3}\.\d{3,}(?:%2C|[,; ]) ?-?\d{1,3}\.\d{3,})`;

/** Coordinates in WKT, map links and after a place word. */
export const statedCoordinates: CustomDetector = {
  id: "stated-coordinates",
  label: "Coordinates in text",
  type: "geo",
  kind: "custom",
  enabled: true,
  match: (input) =>
    captures(input, [
      new RegExp(String.raw`\bPOINT ?(?:Z ?)?\(${PAIR}`, "dgi"),
      new RegExp(String.raw`\bmaps?\b[^\s"']{0,80}?[/@=]${PAIR}`, "dgi"),
      new RegExp(String.raw`\bgeo:${PAIR}`, "dgi"),
      new RegExp(
        String.raw`\b(?:gps|location|coordinates|coords|position|lat(?:itude)?/lon(?:gitude)?)(?: is| at)?:? ?\(?${PAIR}`,
        "dgi",
      ),
    ]),
  generate: generators.geo,
};
