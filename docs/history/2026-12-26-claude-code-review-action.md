---
type: History Entry
title: "2026-12-26 — Claude reviews pull requests, without a stored API key"
description: "A GitHub Action has Claude review each pull request, signing in with Workload Identity Federation."
date: 2026-12-26
tags: [security, tooling]
---

# 2026-12-26 — Claude reviews pull requests, without a stored API key

## What changed

`.github/workflows/claude-code-review.yml` (new) runs `anthropics/claude-code-action` as one
Claude Opus 5.6 agent, with no plugins or sub-agents, when a pull request is opened, updated, reopened or marked ready. Drafts,
forks and Dependabot pull requests are skipped.

## Why

The job signs in to the Claude API with Workload Identity Federation (WIF): GitHub's identity token
for the run is exchanged for a short-lived one, so the repository holds no API key. The IDs in the
workflow are identifiers, not secrets. Usage is billed to the Claude Console organization.

The federation rule has to accept the `pull_request` event, or the sign-in fails with a 401.

This is CI only. The app itself still makes no AI calls or outbound requests.

It first used the `code-review` plugin, which runs several agents. That cost about $1.07 to review a
13-line file, so a single agent replaced it.

## Verification

- zizmor 1.30.1 and actionlint: no findings.
- `docs:check`: passes.
- WIF sign-in and inline comments worked on a test pull request (#65), with the plugin version.
- The single-agent version hasn't run yet: the action skips itself until the workflow is on `main`.
