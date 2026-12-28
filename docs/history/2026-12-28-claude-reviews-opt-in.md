---
type: History Entry
title: "2026-12-28 — Claude reviews are opt-in"
description: "Claude reviews a pull request only when the claude-review label is added, and uses Sonnet 5.6."
date: 2026-12-28
tags: [tooling]
---

# 2026-12-28 — Claude reviews are opt-in

## What changed

`.github/workflows/claude-code-review.yml` now runs only when a label is added to a pull request, and
the shared workflow in `etiennedelange/workflows` reviews only if that label is `claude-review`. For
another review, remove the label and add it again. The shared workflow also moves from Claude Opus 5.6
to Claude Sonnet 5.6. Sign-in is unchanged: see
[Claude reviews pull requests](2026-12-26-claude-code-review-action.md).

## Why

Reviewing every pull request cost too much. Sonnet 5.6 costs half as much per token as Opus 5.6.

## Verification

- actionlint: no findings.
