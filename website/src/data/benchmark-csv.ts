export const names: Record<string, string> = {
  "gliner-x-small": "GLiNER X-Small",
  "gliner-multi-pii": "GLiNER Multi PII",
  "pii-nano": "Newmean Nano",
  "pii-small": "Newmean Small",
  "pii-medium": "Newmean Medium",
  "pii-large": "Newmean Large",
  baltic: "BalticML",
  nym: "Nym Base",
  "nym-small": "Nym Small",
  privacy: "OpenAI Privacy Filter",
  multilang: "Multilang PII NER",
  rules: "Rules only",
};

export const read = (csv: string) => {
  const [header, ...lines] = csv.trim().split("\n");
  const columns = header!.split(",");
  return lines.map((line) => {
    const cells = line.split(",");
    const cell = (key: string) => {
      const value = cells[columns.indexOf(key)];
      if (!value) throw new Error("Missing benchmark field " + key);
      return value;
    };
    const number = (key: string) => {
      const value = Number(cell(key));
      if (!Number.isFinite(value)) throw new Error("Invalid benchmark field " + key);
      return value;
    };
    return { cell, number };
  });
};
