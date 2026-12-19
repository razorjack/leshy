import { expect, it } from "vite-plus/test";
import { digest } from "../scripts/climb/score.ts";
import { nfcRows, secondInput } from "../scripts/studies/second-pass.ts";

it("reuses the exact normalization development set", () => {
  const rows = nfcRows();
  expect(rows).toHaveLength(4389);
  expect(digest(rows)).toBe("c4aa0fa2ee0184eb2b30c6d45793f790ce2a4fb981b8d65448c494d76b427892");
});

it("changes word initials without moving offsets or consulting annotations", () => {
  const input = '🔧 error_id=42a | person="a\u0301da lópez" ßeta o’neil 𐐨';
  const titled = secondInput(input, "initials");
  expect(titled).toBe('🔧 Error_id=42a | Person="A\u0301da López" ßeta O’Neil 𐐀');
  expect(titled.length).toBe(input.length);
  expect(secondInput(input, "nfc")).toBe(input.replace("a\u0301", "á"));
});
