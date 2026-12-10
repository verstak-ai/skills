// The server's prose the slice:reality guard reads (graph @nks/nks-dev, nodes #12886, #12889): the
// missing-node line of `look` and the author/session header lines of `history(action="delta")`.
// The server speaks either language whatever the delivery's, so both forms are matched.
export const REALITY_NOT_FOUND_RE = /not found|\u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d/i;
export const REALITY_DELTA_HEADER_RE =
  /^\s*(?:\u0430\u0432\u0442\u043e\u0440|author|\u0441\u0435\u0441\u0441\u0438\u044f|session)\s*:/i;
