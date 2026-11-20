#!/usr/bin/env python3
"""Split a SQL file into top-level statements for the CodeBro SQL harness.

The dashboard/API may execute each statement on a fresh connection, so the
harness needs to replay a migration one statement at a time.  A harmless
looking `;` inside a dollar-quoted function body or a string literal must not
be treated as a statement boundary, so this scanner tracks quotes, dollar
quotes and comments.

Usage:
  python3 split-sql.py FILE [--strip-transaction]

Statements are written to stdout separated by ASCII record separator (0x1e).
With --strip-transaction, standalone BEGIN/COMMIT/ROLLBACK statements are
omitted: the session-isolation check runs the body statements on separate
connections, while the normal harness run tests the real transaction wrapper.
"""

import re
import sys

TAG_RE = re.compile(r"\$([A-Za-z_][A-Za-z0-9_]*)?\$")
TRANSACTION_ONLY = {"begin", "begin work", "commit", "commit work", "rollback"}


def split_sql(text: str) -> list[str]:
    statements: list[str] = []
    buf: list[str] = []
    state = "normal"
    tag = ""
    i, n = 0, len(text)

    while i < n:
        ch = text[i]
        if state == "normal":
            if text.startswith("--", i):
                state = "line"
                buf.append(ch)
                i += 1
                continue
            if text.startswith("/*", i):
                state = "block"
                buf.extend("/*")
                i += 2
                continue
            if ch == "'":
                state = "single"
                buf.append(ch)
                i += 1
                continue
            if ch == '"':
                state = "double"
                buf.append(ch)
                i += 1
                continue
            if ch == "$":
                match = TAG_RE.match(text, i)
                if match:
                    tag = match.group(0)
                    buf.append(tag)
                    i = match.end()
                    state = "dollar"
                    continue
            if ch == ";":
                statement = "".join(buf).strip()
                if statement:
                    statements.append(statement)
                buf = []
                i += 1
                continue
            buf.append(ch)
            i += 1
            continue

        if state == "line":
            buf.append(ch)
            if ch == "\n":
                state = "normal"
            i += 1
            continue

        if state == "block":
            if text.startswith("*/", i):
                buf.extend("*/")
                i += 2
                state = "normal"
                continue
            buf.append(ch)
            i += 1
            continue

        if state in ("single", "double"):
            quote = "'" if state == "single" else '"'
            if ch == quote:
                if i + 1 < n and text[i + 1] == quote:
                    buf.extend(quote * 2)
                    i += 2
                    continue
                state = "normal"
            buf.append(ch)
            i += 1
            continue

        # Inside a dollar-quoted body: only the matching tag closes it.
        if text.startswith(tag, i):
            buf.append(tag)
            i += len(tag)
            state = "normal"
            continue
        buf.append(ch)
        i += 1

    tail = "".join(buf).strip()
    if tail:
        statements.append(tail)
    return statements


def main() -> None:
    args = sys.argv[1:]
    paths = [arg for arg in args if not arg.startswith("--")]
    if len(paths) != 1:
        raise SystemExit("usage: split-sql.py FILE [--strip-transaction]")
    path = paths[0]
    strip = "--strip-transaction" in args
    with open(path, encoding="utf-8") as handle:
        statements = split_sql(handle.read())
    if strip:
        statements = [
            statement
            for statement in statements
            if re.sub(r"\s+", " ", statement).strip().lower() not in TRANSACTION_ONLY
        ]
    sys.stdout.write("\x1e".join(statements))
    if statements:
        sys.stdout.write("\n")


if __name__ == "__main__":
    main()
