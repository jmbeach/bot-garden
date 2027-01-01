---
parent: high-level-design
prefix: THEME
---

# Theme

## Context and Design Philosophy

The dashboard stays open all day beside other windows, so it has to suit both a bright and a dark desktop. `theme` decides whether the page is light or dark, and draws the backdrop that everything else sits on.

## Which theme is used

The user's own choice comes first. Until they make one, the dashboard follows the operating system, including when it changes while the page is open.

A toggle in the header switches between light and dark. Using it is a choice, which the browser remembers and which then holds whatever the operating system does. The toggle shows the theme it would switch to: a moon in light mode, a sun in dark mode.

The choice is saved as `bot-garden-theme`. One saved under the project's earlier name is moved when the page loads, and counts as the user's choice like any other.

## One theme for the whole page

There is one current theme. It is held in one place, and every part of the page reads it from there, so all of them change together. Nothing keeps its own copy, because a copy can miss a change and leave part of the page in the wrong theme.

The right theme is in place before anything is drawn, so a reload in dark mode never flashes light. This includes a choice saved under the earlier name, so the step that runs before the first paint moves it too.

## Backdrop

The page has a floral pattern behind it and flowers around the API key form, each with a version for light and dark. They are decoration: they never cover text or take clicks.

Some text sits directly on the floral pattern, with no card behind it. The pattern is therefore faded in both themes, enough to stay recognizable as flowers without competing with that text. In light mode it shows at a fifth of its full strength over the page's cream background. Text placed on either version still has to be readable over all of its colors, which each component sees to for its own text.

## Decisions & Alternatives

| Decision | Chosen | Alternatives Considered | Rationale |
|---|---|---|---|
| Default theme | Follow the operating system | Always light | It matches the windows around the dashboard without any setup |
| Where the theme is held | Once, shared by the page | Each component works it out and watches for changes | Separate copies can disagree |
| First paint | Set the theme before the page is drawn | Set it once the app has started | Starting the app takes long enough for the wrong theme to be seen |
| Keeping text on the light pattern readable | Fade the whole pattern | A panel behind each piece of text; a second, paler image | A panel leaves the rest of the page busy and must be repeated wherever text appears. A second image would have to be kept in step with the first |

## Open Questions & Future Decisions

### Deferred

1. A way back to following the operating system after choosing a theme.

## Relies on

- Tests of the whole page receive sessions through the fake event stream (`connection` § Fake event stream for tests). Pinned by "changes every card's theme after cards have come and gone" in `src/__tests__/LiveSessions.test.tsx`.

## References

- [High-level design](../../high-level-design.md): plain React state, and saved values follow the project's name.
