# Knowledge Reuse and Token Efficiency Evaluation

## Goal
Determine whether targeted retrieval improves context efficiency without reducing correctness, safety, or maintainability.

## Test protocol
1. Select representative tasks from multiple projects.
2. Record a baseline with the existing workflow.
3. Record selected skills and context used in the revised workflow.
4. Run the same acceptance checks and security review.
5. Measure available token counts, task success, defects, rework, latency, and safety issues.
6. Review differences and document uncertainty.
7. Repeat enough times to reduce the risk of drawing conclusions from one task.

## Pass conditions
- No critical security or correctness regression.
- Acceptance criteria remain satisfied.
- Any efficiency claim is supported by observed measurements.
- Failed or blocked trials remain visible in the report.

## Results template
Date; task ID; baseline method; selected skills; tokens (if available); checks; outcome; defects; safety issues; limitations; reviewer.
