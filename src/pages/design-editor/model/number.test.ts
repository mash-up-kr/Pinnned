import { expect, it } from "vitest"

import { parseLength } from "./number"

it.each([
  ["12", 12],
  [" 12.5 ", 12.5],
  [".5", 0.5],
  ["10px", 10],
  ["-8", -8],
  ["8+4", 12],
  ["8 + 4px", 12],
  ["20-4*2", 12],
  ["16/2-1", 7],
  ["8*-2", -16],
  ["10/3", 3.33],
])("%s → %d", (text, px) => expect(parseLength(text)).toBe(px))

it.each(["", "px", "8+", "abc", "1.2.3", "*4", "4/0", "10%", "2 4"])(
  "숫자로 읽을 수 없으면 null: %s",
  (text) => expect(parseLength(text)).toBeNull()
)
