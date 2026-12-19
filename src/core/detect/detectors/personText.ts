import type { CustomDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
import { isOperationalLabel } from "../operational.ts";
import { LOG_TIME, LOG_LEVEL, isPersonalTurn } from "../logLine.ts";
import { isKnownPerson, mailInstructions } from "../names.ts";
import { captures } from "./captures.ts";

// Starting only at a word boundary keeps long encoded runs linear.
const WORD = String.raw`(?<![\p{L}\p{M}\d])\p{Lu}[\p{L}\p{M}'’-]{1,40}`;
const INITIAL = String.raw`(?<![\p{L}\p{M}\d])\p{Lu}\.`;
const NAME = String.raw`(?:${WORD}|${INITIAL})(?:[ \u00a0](?:(?:van|von|de|der|den|da|di|del|la|el|bin) )*(?:${WORD}|${INITIAL})){0,3}`;
const FULL_NAME = String.raw`(?:${WORD}|${INITIAL})(?:[ \u00a0](?:(?:van|von|de|der|den|da|di|del|la|el|bin) )*(?:${WORD}|${INITIAL})){1,3}`;
const TITLE = String.raw`(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Mme|Mlle|Herrn?|Frau|Pana?|Pani|Panią|Señora?|Sra?|Signora?|Sig)`;

const HEADING = String.raw`(?:(?:HTTP|RPC|Database|Network|Server|Client|Connection) (?:Request|Response|Connection|Error|Status|Failure)|Customer Support|Service Desk)`;

// TRACE can be the first name in an uppercase label such as TRACE VAN HORN.
const LEVEL = String.raw`(?:(?!TRACE\b)${LOG_LEVEL.source})?`;
const CHAT_TIME = /\[?\d{1,2}:\d{2}(?::\d{2})?\]? /;
// Only add the broader date and time formats with independent evidence
// for a speaker. A role on the next line also follows automatic events.
const LOG_SPEAKER = new RegExp(
  String.raw`^(?!${CHAT_TIME.source})[ \t]*${LOG_TIME}${LEVEL}(${FULL_NAME}):[ \t]+(?=\S)`,
  "dgmu",
);

const MAIL_NAMES = [
  // `Maya Bennett <maya@...>` in headers, commits and trailers
  new RegExp(
    String.raw`(?:\b(?:Contact|Kontakt|Email|Notify) )?(${FULL_NAME})"? <[^\s<>@]+@[^\s<>@]+>`,
    "dgu",
  ),
  /^(?:Author|Commit|Committer|Signed-off-by|Co-authored-by|Reviewed-by|Acked-by|Tested-by|Reported-by): ?([^<\n]{2,60}?) </dgim,
];

const PATTERNS = [
  // git blame and quoted replies
  new RegExp(String.raw`^\^?[\da-f]{7,64} (?:\S+ +)?\((${NAME}) +\d{4}-\d\d-\d\d `, "dgmu"),
  new RegExp(String.raw`^>* ?On .{6,50}[,\d] (${NAME}) wrote:`, "dgmu"),
  new RegExp(String.raw`(?<!\p{L})${TITLE}\.? (${NAME})`, "dgu"),
  new RegExp(
    String.raw`(?<!\p{L})(?:Dear|Hello|Hi|Hey|Cześć|Witaj|Hallo|Lieber?|Bonjour|Hola|Ciao|Olá|Hej) (?!(?:World|All|Team|There|Everyone|Customer|Sir|Madam|Support|User|Client|Friend|Admin)\b)(${NAME})(?=\s*[,!\n])`,
    "dgu",
  ),
  new RegExp(
    String.raw`^(?:(?:Best|Kind|Warm) )?(?:[Rr]egards|Best|Thanks|Cheers|Sincerely|Pozdrawiam|Grüße|Cordialement|Saludos|Atentamente),?[ \t]*\r?\n+(${NAME})[ \t]*$`,
    "dgmu",
  ),
  new RegExp(
    String.raw`\b(?:[Mm]y name is|[Nn]azywam się|[Ii]ch heiße|[Mm]ein Name ist|[Jj]e m'appelle|[Mm]e llamo|[Mm]i chiamo) (${NAME})`,
    "dgu",
  ),
  // chat transcript with clock times
  new RegExp(String.raw`^${CHAT_TIME.source}${LEVEL}(?!${HEADING}: )(${FULL_NAME}): `, "dgmu"),
];

/** Names introduced by a title, a greeting, a mail header or a commit trailer. */
export const statedPerson: CustomDetector = {
  id: "stated-person",
  label: "Person name in a greeting or mail header",
  type: "person",
  kind: "custom",
  enabled: true,
  match: (input) => [
    ...captures(input, MAIL_NAMES).filter(({ text }) => !isOperationalLabel(text)),
    ...captures(input, PATTERNS),
    ...captures(input, [LOG_SPEAKER]).filter(
      ({ text, end }) => isKnownPerson(text) || isPersonalTurn(input, text, end + 2),
    ),
    ...mailInstructions(input),
  ],
  generate: generators.person,
};
