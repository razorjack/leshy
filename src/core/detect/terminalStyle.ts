// Recognize SGR styling only. Other escapes can move the cursor or carry data.
// Bound parameter lengths to avoid treating arbitrary numbers as colors.
export const sgrPattern = String.raw`\[\d{0,3}(?:[;:]\d{0,3}){0,15}m`;
export const printedStyle = String.raw`(?:\x1b|\\x1[Bb]|\\u001[Bb])` + sgrPattern;
