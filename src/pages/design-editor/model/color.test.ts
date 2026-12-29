import { expect, it } from "vitest"

import { parseHex } from "./color"

it.each([
  ["#6cbcf9", "#6cbcf9"],
  ["6CBCF9", "#6cbcf9"],
  [" #fff ", "#ffffff"],
  ["0F3", "#00ff33"],
])("색 코드를 읽는다: %s", (text, hex) => {
  expect(parseHex(text)).toBe(hex)
})

it.each(["", "파랑", "#12", "#12345", "#1234567", "red"])(
  "색 코드가 아니면 읽지 않는다: %s",
  (text) => {
    expect(parseHex(text)).toBeNull()
  }
)
