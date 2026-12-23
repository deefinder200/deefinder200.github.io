#!/usr/bin/env python3
"""PreToolUse hook: stop Claude from merging pull requests or pushing to main.

Exit code 2 blocks the tool call; the message on stderr is shown to Claude.
"""
import json
import re
import subprocess
import sys

PROTECTED = ("main", "master", "gh-pages")


def block(reason):
    print(f"Blocked by .claude/hooks/block-merge.py: {reason}. "
          "Merging and pushing to protected branches is left to the repo owner.",
          file=sys.stderr)
    sys.exit(2)


def current_branch(cwd):
    try:
        out = subprocess.run(["git", "rev-parse", "--abbrev-ref", "HEAD"],
                             cwd=cwd or None, capture_output=True, text=True, timeout=5)
        return out.stdout.strip()
    except Exception:
        return ""


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return
    command = (data.get("tool_input") or {}).get("command", "")
    if not command:
        return

    # Merging a pull request (CLI, REST API, or enabling auto-merge).
    if re.search(r"\bgh\s+pr\s+merge\b", command):
        block("`gh pr merge` is not allowed")
    if re.search(r"pulls/\d+/(merge|ccr/auto_merge)\b", command):
        block("the pull request merge API is not allowed")
    if re.search(r"repos/[^/\s]+/[^/\s]+/merges\b", command):
        block("the branch merge API is not allowed")

    # Pushing to a protected branch.
    for segment in re.split(r"&&|\|\||;|\||\n", command):
        if not re.search(r"\bgit\b.*\bpush\b", segment):
            continue
        names = "|".join(PROTECTED)
        if re.search(rf"(\s|:|\+)(refs/heads/)?({names})(\s|$)", segment):
            block("pushing to a protected branch is not allowed")
        if re.search(r"\s--(all|mirror)\b", segment):
            block("`git push --all/--mirror` is not allowed")
        # A bare `git push` / `git push origin` while on a protected branch.
        args = segment.split("push", 1)[1].split()
        positional = [a for a in args if not a.startswith("-")]
        if len(positional) <= 1 and current_branch(data.get("cwd")) in PROTECTED:
            block("pushing while on a protected branch is not allowed")


if __name__ == "__main__":
    main()
