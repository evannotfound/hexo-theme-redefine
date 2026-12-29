## Context

The homepage separates publication details from a bordered footer. The banner
uses the configured title size at every width.

## Goals / Non-Goals

Keep the current card padding, outer frame and cover. Simplify the metadata
and correct phone title sizing. Leave site typography and article pages alone.

## Decisions

- In `post-card.ejs`, keep Read more and its accessible post title alongside
  the wrapping metadata. Use one icon per group and localized punctuation
  outside the links. Remove homepage word-count calculations and settings.
- Apply the existing visibility and quantity rules to `getCategoryPaths`,
  linking the last category in each selected path. The shared helper remains
  available for complete article paths.
- In `home-banner.ejs`, scale the configured title to 81% below `sm` and use
  its full size from `sm` up. With the default 2.8rem, this reproduces the
  phone size from v2.9.0, when two 90% factors applied to the title and root.

## Risks / Trade-offs

Similar category names lose parent context on cards. Each link still points
to its specific category. Long lists can wrap, and phones retain their
single-label treatment. Custom title sizes use the same phone proportion.
