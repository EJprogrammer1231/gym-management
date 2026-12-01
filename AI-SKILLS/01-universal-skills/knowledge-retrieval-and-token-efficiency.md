# Knowledge Retrieval and Token Efficiency

## Objective
Reduce irrelevant context without sacrificing correctness, security, or task success.

## Method
- Start from the task and impacted files; retrieve targeted skills.
- Prefer concise summaries that link to authoritative detail.
- Load full documents only when a decision or implementation depends on their details.
- Avoid duplicate copies of the same rule across multiple skills.
- Keep project facts out of universal skills.
- Cache/reuse only when the agent's platform actually supports it and freshness is checked.

## Evaluation
Compare a baseline and revised workflow on representative tasks. Track context tokens if available, task success, defect rate, safety violations, latency, and rework. A lower token count is not an improvement if correctness or safety degrades.
