export const states = ["Full", "Partial", "Missed"] as const;
export const state = (mask: string) => {
  if (!mask.includes("0")) return 0;
  return mask.includes("1") ? 1 : 2;
};

export const stripPaths = (masks: string[]) => {
  const paths = ["", "", ""];
  for (const [index, mask] of masks.entries()) {
    const s = state(mask);
    paths[s] += "M" + (index * 5 + 0.5) + " 24v-" + [24, 17, 10][s] + "h4V24Z";
  }
  return paths;
};

export const visible = (text: string, mask: string) => {
  let index = 0;
  return text.replace(/[\p{L}\p{N}]/gu, (letter) => (mask[index++] === "1" ? "•" : letter));
};
