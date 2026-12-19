import { isExplicitCompany } from "../companies.ts";
import { field, scanKeyValues } from "../keyContext.ts";
import { isKnownPerson } from "../names.ts";
import { isRoleField } from "../operational.ts";
import type { Records } from "./types.ts";

const RESPONSE = /^HTTP\/[123](?:\.\d)?[ \t]+[1-5]\d\d(?:[ \t]+([^\r\n]{1,120}))?(?=\r?$)/gim;
const REASON =
  /^(?:Continue|Switching Protocols|OK|Created|Accepted|No Content|Partial Content|Moved Permanently|Found|See Other|Not Modified|Temporary Redirect|Permanent Redirect|Bad Request|Unauthorized|Forbidden|Not Found|Method Not Allowed|Not Acceptable|Request Timeout|Conflict|Gone|Precondition Failed|Payload Too Large|Unsupported Media Type|Unprocessable (?:Entity|Content)|Too Many Requests|Internal Server Error|Not Implemented|Bad Gateway|Service Unavailable|Gateway Timeout)$/i;
const HEADER = /\r?\n([a-z][\w-]{0,63}):([^\r\n]{0,4096})(?=\r?\n|$)/diy;
const PRODUCT =
  /^(?:nginx|Apache|Microsoft-IIS|Caddy|lighttpd|gunicorn|Jetty|Tomcat|OpenResty)\/\d{1,4}(?:\.\d{1,5}){0,3}$/i;

const HEADER_NAME =
  /^(?:x-[\w-]+|content-[\w-]+|access-control-[\w-]+|server|date|connection|age|vary|cache-control|allow|transfer-encoding|strict-transport-security|set-cookie|location|retry-after|last-modified|expires|accept-ranges|referrer-policy|www-authenticate)$/i;
const COOKIE_FLAGS =
  /;[ \t]*(?:HttpOnly|Secure|Partitioned|SameSite=(?:Strict|Lax|None))(?=[ \t]*(?:;|$))/gi;

const fixed = new Map([
  ["connection", /^(?:keep-alive|close|upgrade)$/i],
  [
    "cache-control",
    /^(?:(?:private|public|no-store|no-cache|must-revalidate|immutable|max-age=\d+)(?:,[ \t]*|$))+$/i,
  ],
  ["x-frame-options", /^(?:deny|sameorigin)$/i],
  ["x-content-type-options", /^nosniff$/i],
  ["content-encoding", /^(?:gzip|br|identity|deflate|zstd)$/i],
  ["transfer-encoding", /^chunked$/i],
  ["content-language", /^[a-z]{2}(?:-[a-z]{2})?$/i],
  ["allow", /^(?:(?:GET|HEAD|PUT|POST|DELETE|PATCH|OPTIONS)(?:,[ \t]*|$))+$/i],
]);

const headerValue = (records: Records, key: string, value: string, start: number) => {
  const end = start + value.length;
  if (key === "server" && PRODUCT.test(value)) {
    records.syntaxStarts.add(start);
    records.syntax.push({ start, end });
    return;
  }
  if (fixed.get(key)?.test(value)) records.syntax.push({ start, end });
  if (key === "server" && isExplicitCompany(value))
    records.fields.push(field("company", value, start));
  if (key === "set-cookie") {
    for (const flag of value.matchAll(COOKIE_FLAGS)) {
      const offset = start + flag.index;
      records.syntax.push({ start: offset + 1, end: offset + flag[0].length });
    }
  }
  if (!key.startsWith("x-")) return;
  if (isRoleField(key) && value.length <= 120 && isKnownPerson(value))
    records.fields.push(field("full_name", value, start));
  // The generic scanner consumes the first assignment as the header's value.
  if (!/^[\w.-]{1,120}=/.test(value)) return;
  for (const entry of scanKeyValues(value)) {
    records.fields.push({
      ...entry,
      valueStart: start + entry.valueStart,
      valueEnd: start + entry.valueEnd,
    });
  }
};

export const scanHttp = (input: string, records: Records) => {
  for (const response of input.matchAll(RESPONSE)) {
    const end = response.index + response[0].length;
    if (response[1] && REASON.test(response[1]))
      records.syntax.push({ start: response.index, end });
    HEADER.lastIndex = end;
    let header;
    while ((header = HEADER.exec(input))) {
      const key = header[1]!.toLowerCase();
      const raw = header[2]!;
      const value = raw.trim();
      const start = header.indices![2]![0] + raw.indexOf(value);
      if (HEADER_NAME.test(key)) records.syntax.push({ start: header.indices![1]![0], end: start });
      if (value) headerValue(records, key, value, start);
    }
  }
};
