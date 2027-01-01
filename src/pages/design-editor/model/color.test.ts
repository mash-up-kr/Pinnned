import { expect, it } from "vitest"

import { parseColor } from "./color"

it.each([
  ["#6cbcf9", { hex: "#6cbcf9" }],
  ["6CBCF9", { hex: "#6cbcf9" }],
  [" #fff ", { hex: "#ffffff" }],
  ["0F3", { hex: "#00ff33" }],
  ["#6CBCF980", { hex: "#6cbcf9", opacity: 50 }],
  ["6cbcf9ff", { hex: "#6cbcf9", opacity: 100 }],
  ["#0f38", { hex: "#00ff33", opacity: 53 }],
  ["rgb(232, 69, 58)", { hex: "#e8453a" }],
  ["rgba(232,69,58,0.5)", { hex: "#e8453a", opacity: 50 }],
  ["rgba(232, 69, 58, .25)", { hex: "#e8453a", opacity: 25 }],
  ["rgb(232 69 58 / 30%)", { hex: "#e8453a", opacity: 30 }],
])("색을 읽는다: %s", (text, color) => {
  expect(parseColor(text)).toEqual(color)
})

it.each([
  "",
  "파랑",
  "#12",
  "#12345",
  "#1234567",
  "red",
  "rgb(1,2)",
  "rgb(256,0,0)",
])("색이 아니면 읽지 않는다: %s", (text) => {
  expect(parseColor(text)).toBeNull()
})
