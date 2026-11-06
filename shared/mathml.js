/**
 * Local MathML for the cabinet's exact-area strings.
 *
 * The strings are produced by the threedee cabinet (integers, ratios,
 * sums, products, and square roots). Nothing is loaded from a CDN.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */

function tokenize(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === " ") {
      i += 1;
      continue;
    }
    if ("+-*/()".includes(ch)) {
      tokens.push(ch);
      i += 1;
      continue;
    }
    if (ch === "s" && input.startsWith("sqrt", i)) {
      tokens.push("sqrt");
      i += 4;
      continue;
    }
    const match = /^\d+/.exec(input.slice(i));
    if (match) {
      tokens.push(match[0]);
      i += match[0].length;
      continue;
    }
    throw new Error(`bad area token at ${i}: ${input}`);
  }
  return tokens;
}

function parse(exact) {
  const tokens = tokenize(exact);
  let i = 0;
  const peek = () => tokens[i];
  const eat = (kind) => {
    if (tokens[i] !== kind) throw new Error(`expected ${kind} in ${exact}`);
    i += 1;
  };
  function expr() {
    let node = term();
    while (peek() === "+" || peek() === "-") {
      const op = tokens[i];
      i += 1;
      node = { op, left: node, right: term() };
    }
    return node;
  }
  function term() {
    let node = factor();
    while (peek() === "*" || peek() === "/") {
      const op = tokens[i];
      i += 1;
      node = { op, left: node, right: factor() };
    }
    return node;
  }
  function factor() {
    if (peek() === "+") {
      i += 1;
      return factor();
    }
    if (peek() === "-") {
      i += 1;
      return { op: "neg", right: factor() };
    }
    if (peek() === "sqrt") {
      eat("sqrt");
      eat("(");
      const body = expr();
      eat(")");
      return { op: "sqrt", right: body };
    }
    if (peek() === "(") {
      eat("(");
      const body = expr();
      eat(")");
      return body;
    }
    if (/^\d+$/.test(peek() ?? "")) {
      const value = tokens[i];
      i += 1;
      return { op: "num", value };
    }
    throw new Error(`bad factor in ${exact}`);
  }
  const tree = expr();
  if (i !== tokens.length) throw new Error(`leftover in ${exact}`);
  return tree;
}

function emit(node) {
  if (node.op === "num") return `<mn>${node.value}</mn>`;
  if (node.op === "sqrt") return `<msqrt>${emit(node.right)}</msqrt>`;
  if (node.op === "neg") return `<mrow><mo>-</mo>${emit(node.right)}</mrow>`;
  if (node.op === "/") {
    return `<mfrac>${emit(node.left)}${emit(node.right)}</mfrac>`;
  }
  const op = node.op === "*" ? "·" : node.op;
  return `<mrow>${emit(node.left)}<mo>${op}</mo>${emit(node.right)}</mrow>`;
}

/** Presentational MathML for a canonical exact string. */
export function exactToMathML(exact) {
  return `<math xmlns="http://www.w3.org/1998/Math/MathML">${emit(parse(exact))}</math>`;
}

export function parseExact(exact) {
  return parse(exact);
}
