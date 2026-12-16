const SAFE_EXTENSION = /\.(?:log|txt|jsonl?|ndjson|csv|tsv|xml|ya?ml|sql|md|rb|har)$/i;

export const scrubbedName = (name: string | undefined): string => {
  const extension = name?.match(SAFE_EXTENSION)?.[0] ?? ".txt";
  return "scrubbed" + extension.toLowerCase();
};

/** Hands the text to the browser as a download; nothing leaves the tab. */
export const download = (text: string, name: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};
