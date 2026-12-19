import type { PrecisionCase } from "./precision.ts";

const responses = {
  explore: [
    "200 OK",
    "201 Created",
    "204 No Content",
    "301 Moved Permanently",
    "304 Not Modified",
    "400 Bad Request",
    "401 Unauthorized",
    "403 Forbidden",
    "404 Not Found",
    "409 Conflict",
    "429 Too Many Requests",
    "500 Internal Server Error",
    "502 Bad Gateway",
    "503 Service Unavailable",
  ],
  confirm: [
    "100 Continue",
    "202 Accepted",
    "206 Partial Content",
    "302 Found",
    "307 Temporary Redirect",
    "308 Permanent Redirect",
    "405 Method Not Allowed",
    "408 Request Timeout",
    "410 Gone",
    "412 Precondition Failed",
    "415 Unsupported Media Type",
    "422 Unprocessable Content",
    "501 Not Implemented",
    "504 Gateway Timeout",
  ],
};

const headers = {
  explore: [
    "Content-Type: application/json; charset=utf-8\nContent-Length: 137",
    "Server: nginx/1.26.2\nConnection: keep-alive",
    "Date: Tue, 17 Dec 2024 12:42:11 GMT\nCache-Control: no-store",
    "Vary: Accept-Encoding\nContent-Encoding: gzip",
    "Access-Control-Allow-Origin: *\nAccess-Control-Allow-Methods: POST, GET, OPTIONS",
    "Transfer-Encoding: chunked\nX-Content-Type-Options: nosniff",
    "Strict-Transport-Security: max-age=31536000; includeSubDomains\nX-Frame-Options: DENY",
    "Retry-After: 30\nX-RateLimit-Remaining: 17",
    "Last-Modified: Wed, 11 Dec 2024 01:23:45 GMT\nAccept-Ranges: bytes",
    "Content-Language: en-US\nReferrer-Policy: strict-origin-when-cross-origin",
    "Allow: GET, POST, HEAD\nContent-Type: text/plain",
    "Cache-Control: public, max-age=300\nAge: 18",
  ],
  confirm: [
    "Content-Type: text/html; charset=UTF-8\nContent-Length: 8192",
    "Server: Apache/2.4.61\nConnection: close",
    "Date: Fri, 11 Oct 2024 09:11:07 GMT\nCache-Control: private, no-cache",
    "Vary: Origin, Accept-Encoding\nContent-Encoding: br",
    "Access-Control-Allow-Headers: Authorization, Content-Type\nAccess-Control-Max-Age: 3600",
    "Transfer-Encoding: chunked\nTrailer: Expires",
    "X-Frame-Options: SAMEORIGIN\nStrict-Transport-Security: max-age=63072000; includeSubDomains; preload",
    "Retry-After: 120\nRateLimit-Limit: 50",
    "Expires: Mon, 08 Jan 2024 22:57:11 GMT\nContent-Range: bytes 0-399/1024",
    "Content-Language: pl-PL\nReferrer-Policy: no-referrer",
    "Allow: PATCH, DELETE, OPTIONS\nContent-Type: application/problem+json",
    "Cache-Control: max-age=600, must-revalidate\nAge: 211",
  ],
};

const inserts = {
  explore: [
    ["X-Owner: @", "Marta Stone", "person"],
    ["X-Company: @", "Orchid Hills LLC", "org"],
    ["Server: @", "Ivory Coastline GmbH", "org"],
    ["From: @", "arnie@meadow.test", "email"],
    ["X-Trace: username=@", "hazel47", "username"],
    ["Location: /accounts?email=@", "rob@cedar.test", "email"],
    ['X-Note: full_name="@"', "Chloé Roy", "person"],
    ['\n{"company":"@"}', "Lake North", "org"],
    ["Set-Cookie: session=@; HttpOnly; Secure", "dusk47fawn862", "token"],
  ],
  confirm: [
    ["X-Reviewer: @", "Mateo Fox", "person"],
    ["X-Organization: @", "Aspen Lake Ltd", "org"],
    ["Server: @", "Honey River LLC", "org"],
    ["Reply-To: @", "koi@violet.test", "email"],
    ["X-Context: user=@", "ruby82", "username"],
    ["Location: /view?from=@", "zora@basil.test", "email"],
    ["X-Comment: full_name='@'", "André Dale", "person"],
    ['\n{"organization":"@"}', "Willow Cape", "org"],
    ["Set-Cookie: session_id=@; Secure; SameSite=Lax", "field57leaf98", "token"],
  ],
} as const;

type Split = keyof typeof headers;
const frames = {
  explore: ["HTTP/1.1 ", "HTTP/2 ", "Received response\nHTTP/1.0 ", "🔌\r\nHTTP/1.1 "],
  confirm: ["HTTP/3 ", "Upstream\r\nHTTP/2 ", "Response:\nHTTP/1.1 ", "↓\nHTTP/1.0 "],
};

const responseCases = (split: Split, status: number, header: number, style: number) => {
  const prefix = frames[split][style]! + responses[split][status]!;
  const fields = headers[split][header]!.split("\n");
  const eol = style % 2 === 0 ? "\r\n" : "\n";
  const base = [prefix, ...fields];
  const clean = base.join(eol);
  const id = [split, status, header, style].join("/");
  const rows: PrecisionCase[] = [
    {
      id: id + "/clean",
      format: String(header),
      input: clean,
      gold: [],
      controls: [{ start: 0, end: clean.length }],
    },
  ];
  for (const [index, [line, value, type]] of inserts[split].entries()) {
    const lines = [...base];
    const position = line.startsWith("\n")
      ? lines.length
      : 1 + ((index + status + style) % lines.length);
    lines.splice(position, 0, line.replace("\n", eol).replace("@", value));
    const input = lines.join(eol);
    const start = input.indexOf(value);
    const end = start + value.length;
    const controls = [{ start: 0, end: start }];
    if (end < input.length) controls.push({ start: end, end: input.length });
    rows.push({
      id: id + "/" + index,
      format: String(header),
      input,
      gold: [{ start, end, type }],
      controls,
    });
  }
  return rows;
};

export const httpCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const status of responses[split].keys())
    for (const header of headers[split].keys())
      for (const style of frames[split].keys())
        rows.push(...responseCases(split, status, header, style));
  return rows;
};
