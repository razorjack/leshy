import type { KeyDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

const LOGIN_KEY =
  /(?:^|_)(?:user_?name|login(?:_?name)?|nick(?:_?name)?|handle|screen_?name|preferred_?username|samaccountname|user_?principal_?name)$|^user$/i;
const PROFILE_KEY =
  /(?:^|_)(?:twitter|telegram|skype|instagram|facebook|linkedin|github|discord|signal|snapchat|tiktok)(?:_?(?:user(?:name)?|handle|login|nick))?$/i;
// Audit fields hold a login, a service account or an id.
const ACTOR_KEY =
  /(?:^|_)(?:assignee|approver|reviewer|reporter|requester|actor|principal|operator|created_by|updated_by|deleted_by|modified_by|assigned_to|signed_by|uid|owner|author)$/i;

const LOGIN = /^@?[a-z][a-z\d]*(?:[._-][a-z\d]+)*$/;
/** Service accounts and placeholders. */
export const NOT_A_PERSON =
  /^(?:_\w+|admin|administrator|all|anonymous|api|app|automation|batch|bin|bot|ci|cron|daemon|default|deploy|deployment|docker|ec2-user|everyone|git|github-actions|guest|here|import|jenkins|job|mail|migration|mysql|nginx|nobody|node|none|null|postgres|redis|root|runner|scheduler|seed|service|sshd|staff|superuser|support|system|systemd[\w-]*|team|ubuntu|unknown|user|vagrant|web|wheel|worker|www-data)$/i;

// A login is an identity of its own shape: `jdoe42`, not `John Doe`. Declared
// before `person`, whose `_name` pattern would otherwise claim `username`.
export const username: KeyDetector = {
  id: "username",
  label: "Username",
  type: "username",
  kind: "key",
  enabled: true,
  keys: new RegExp([LOGIN_KEY, PROFILE_KEY, ACTOR_KEY].map((key) => key.source).join("|"), "i"),
  accepts: (value, key) => {
    if (LOGIN_KEY.test(key)) return true;
    if (PROFILE_KEY.test(key)) return /^\S+$/.test(value) && !value.includes("/");
    return value.length >= 4 && LOGIN.test(value) && !NOT_A_PERSON.test(value);
  },
  generate: generators.username,
};
