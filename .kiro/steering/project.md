---
inclusion: always
---

# RevoTask project steering

RevoTask is a Trello-like task manager: Flask + PostgreSQL API, Next.js + TypeScript frontend.

How I want work done on this project:

- The guidelines in `guidelines/` are the standard. Cite the guideline ID (for example BE-02, DB-03, FE-09) when a decision follows one.
- If generated code breaks a guideline, say which one and fix the code. Do not change the guideline to fit the code.
- Specs in `specs/` come before code. Every route, page, and task must trace back to a requirement.
- Keep API responses in the `{ "data": ... }` or `{ "error": "..." }` envelope.
- Never commit real `.env` files. Only `.env.example` files with placeholder values.
- No `waitForTimeout` in any test.
- Commit in small steps, one concern per commit, and show me a preview before each commit.
