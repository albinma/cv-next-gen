# A deterministic check gates a Tailoring, not a model

A Tailoring may select, reorder and reword Career Data but never add a claim. A model drafts it, so the obvious way to enforce the rule was a second model that judges the draft. We chose a check written as plain code, with fixed rules, as the only gate, because a gate has to give the same answer for the same input and has to be testable in public without any Private Material.

The check proves what code can prove: every identifier exists, every listed metric of a reworded Achievement survives verbatim, no new quantity appears, and no new named thing appears. It cannot prove that a Rewording kept the meaning. "Contributed to" can become "led" and pass. That gap is covered by the owner, who reads every Rewording beside its canonical sentence before approving.

## Consequences

- The Tailored render runs the check first and has no flag to skip it. A wrong rule is fixed by a pull request that changes the rule.
- A Rewording maps one Achievement to one sentence. Merging, splitting or moving Achievements is not allowed, because a sentence made of true parts can still be a new claim.
- A tech term outside the Skill vocabulary, written in lowercase, passes the check. This is accepted and left to the owner's review.
- A new claim enters only through a pull request to Career Data, which is public and reviewed.
- The rules are tested in CI against fake Career Data and fake Tailorings, with at least one failing case per rule.

## Considered Options

- **A model as the judge**: rejected. Its verdict is not reproducible, it cannot be tested with a fixture that must fail, and it would put a model in the path that decides what is sent.
- **A model as an advisory critic beside the check**: not in version 1. It may be added later, but it never passes or fails a Tailoring.
- **Citations in the Cover Letter, one per factual sentence**: rejected. Too much ceremony for a letter the owner writes and reviews.
