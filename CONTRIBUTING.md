# Contributing to Sci-Fi Designer Studio

## Runtime assets and icon fonts

- Prefer native CSS/text glyphs or locally stored open-source icons for application controls.
- Do not introduce a runtime dependency on a remote icon font or icon CDN.
- If an icon set or font is needed, vendor only the required distributable files into this repository, preserve its license and attribution, and reference the local files.
- Record the upstream project name, exact version, source/CDN identity, source URL, license, attribution requirements, and vendored destination in `docs/THIRD_PARTY_SOURCES.md` and in this file. This keeps the CDN identity and provenance documented even though runtime loading is local.
- Do not use proprietary assets or assets whose license does not permit redistribution.

## Current work scope

Touch-friendly selection and navigation are the active priority. Nine-direction canvas resizing, intelligent component rearrangement during cropping, and component restoration after expansion are explicitly deferred. Keep those tasks out of current fixes until the user reopens them.
