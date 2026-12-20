# APEX project workflow

At the start of every APEX request, read all four files in the repository's `context/` folder before investigating or changing the project.

- `context/features.md`
- `context/proposed-features.md`
- `context/work-recap.md`
- `context/notes.md`

When the user requests a feature or project change, record the request and its agreed scope in `context/proposed-features.md` before implementation. For follow-ups, update the existing entry. Mark the entry complete once its requested scope is finished and captured in the other context files.

## Compatibility review

Before reporting a code observation, recommending a design, or completing a change, trace the affected behavior through its actual callers and dependents. Check relevant frontend fetches and state, API routes and validation, services and MongoDB queries, stored records, and other features that consume the same data. Check both normal usage and any affected transitions or legacy records. For cross-feature changes, name the affected flows and the compatibility checks they need. Verify the affected flows with available checks when implementing a change. State which findings came from source inspection and which behavior was verified at runtime.

## Completion records

After completing the work, review and update these records before handing back:

- `context/features.md` reflects any feature behavior added, changed, or removed.
- `context/work-recap.md` briefly states where work stopped, what was verified, and what remains open.
- `context/notes.md` records the completed work and any decisions or findings relevant to resuming it.
