// Recognize SGR styling only. Other escapes can move the cursor or carry data.
// Bound parameter lengths to avoid treating arbitrary numbers as colors.
export const sgrPattern = String.raw`\[\d{0,3}(?:[;:]\d{0,3}){0,15}m`;
export const printedStyle = String.raw`(?:\x1b|\\x1[Bb]|\\u001[Bb])` + sgrPattern;

// ESC, bracket, up to 16 three-digit parameters with separators, and m.
const maxSgrLength = 2 + 3 + 15 * 4 + 1;
const styleEnd = new RegExp("\x1b" + sgrPattern + "$");
export const followsStyle = (input: string, start: number) =>
  input[start - 1] === "m" && styleEnd.test(input.slice(Math.max(0, start - maxSgrLength), start));
