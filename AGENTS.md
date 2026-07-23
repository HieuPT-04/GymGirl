# Coding Rules

These rules apply to the entire `Gym Girl Be` project.

## Think Before Coding

- State assumptions when a task is ambiguous.
- Ask when a decision affects architecture, data shape, security, or production behavior.
- Prefer the simplest interpretation that satisfies the user's request.
- Do not silently invent features beyond the request.

## Simplicity First

- Write the minimum code that solves the problem.
- Avoid abstractions for single-use code.
- Avoid speculative configuration, extension points, or generic helpers.
- If a solution becomes much larger than the problem, simplify before continuing.

## Surgical Changes

- Touch only files needed for the task.
- Do not refactor adjacent code unless it is required.
- Match the existing style and package structure.
- Remove only unused code created by the current change.
- Mention unrelated issues instead of editing them.

## Goal-Driven Execution

- Turn each task into a verifiable goal.
- For bug fixes, reproduce or clearly identify the failure before changing behavior.
- For new behavior, add focused tests when the change has logic or risk.
- Verify with `./mvnw test` when code or configuration changes affect the application.
