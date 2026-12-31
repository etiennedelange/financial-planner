---
type: History Entry
title: "2026-12-26 — Claude reviews pull requests, without a stored API key"
description: "A GitHub Action has Claude review each pull request, signing in with Workload Identity Federation."
date: 2026-12-26
tags: [security, tooling]
---

# 2026-12-26 — Claude reviews pull requests, without a stored API key

## What changed

`.github/workflows/claude-code-review.yml` (new) calls a shared workflow in the public
`etiennedelange/workflows` repository. That runs `anthropics/claude-code-action` as one Claude Opus
5.6 agent, with no plugins or sub-agents, once per pull request: when it is opened or marked ready.
Drafts, forks and Dependabot pull requests are skipped. For another review, switch the pull request
to draft and back.

## Why

The job signs in to the Claude API with Workload Identity Federation (WIF): GitHub's identity token
for the run is exchanged for a short-lived one, so the repository holds no API key. The IDs in the
shared workflow are identifiers, not secrets. Usage is billed to the Claude Console organization.

The federation rule accepts only `pull_request` runs that go through the shared workflow on its
`main` branch; anything else fails to sign in with a 401.

This is CI only. The app itself still makes no AI calls or outbound requests.

It first used the `code-review` plugin, which runs several agents. That cost about $1.07 to review a
13-line file, so a single agent replaced it. The workflow then moved to the shared repository, so that a change to
the model or prompt is made once. It is called at `@main` rather than a pinned commit for that reason.

## Verification

- zizmor 1.30.1 and actionlint: no findings.
- `docs:check`: passes.
- WIF sign-in and inline comments worked on a test pull request (#65), with the plugin version.
- The single-agent version found the same problems on a second test pull request (#67) for $0.21.
- The shared workflow signed in and commented on a test pull request in another repository.
