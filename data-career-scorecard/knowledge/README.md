# Knowledge Directory

This directory is a placeholder for the original source documents behind the Data Career Readiness Scorecard, such as Kedeisha Bryan's coaching frameworks, the original assessment prompt or GPT instructions, brand guidelines, and approved example reports.

**No original knowledge documents have been imported yet.** None have been fabricated. Until real documents are added, the assessment runs entirely on the migrated specification captured in `config/`, `prompts/`, and `docs/`.

## How to import original knowledge files

1. Collect the originals: the source assessment instructions, any uploaded knowledge files from the original tool, brand voice guides, and approved sample outputs.
2. Remove personal or confidential information first: candidate names, emails, real assessment transcripts, and any client data. Only add material you have the right to store in this repository.
3. Convert each document to Markdown or plain text where possible (PDF and DOCX are harder for Claude to read and diff). Keep the original file name in the first line, for example `Source: Data Career Scorecard GPT instructions.docx`.
4. Save files here using lowercase, hyphenated names, for example `knowledge/original-assessment-instructions.md`.
5. Add one line per file to the index below, describing what it is and where it came from.
6. Compare each document with `config/` and `prompts/`. Where an original document conflicts with the migrated files:
   - If it concerns the preserved methodology (categories, weights, readiness levels, CTA wording, guardrails), update `config/` and `prompts/` to match the original, then run `npm test`.
   - If it concerns a proposed enhancement (the subcriteria rubric, gap prioritization, plan templates), record the difference in `docs/migration-notes.md` and decide whether to adopt the original behavior.
7. Commit the documents and any resulting changes together, with a note in `CHANGELOG.md`.

Claude Code reads this directory when asked. To make a document part of every assessment, reference it from `CLAUDE.md` or from `.claude/skills/data-career-scorecard/SKILL.md`.

## Index

| File | Description | Source |
|---|---|---|
| (none yet) | | |
