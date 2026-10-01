# Licenses for this folder

## Our own data

Everything in `data/` that Training Atlas wrote is released under CC0 1.0 Universal (public domain dedication). The full text is in `data/LICENSE`, copied from creativecommons.org on 2026-10-01. Chosen by Nico on 2026-10-01.

This covers only the `data/` folder. The app's code, design, and fonts are not covered by it.

# Third-party data in this folder

Every dataset or asset brought into `data/` is listed here before it is imported. If a license is unclear, it is not imported.

## free-exercise-db

- Source: https://github.com/yuhonas/free-exercise-db
- License: The Unlicense (public domain), per the repository's README badge and LICENSE.md
- Checked: 2026-09-30
- Commit used: recorded in `data/vendor/free-exercise-db/SOURCE.txt` when downloaded
- Taken: exercise names, primary and secondary muscles, equipment, force, mechanic, category
- Not taken: instruction text and images. Their original source is not documented in the repository.
- How it is used: `scripts/import-exercises.mjs` maps it into `data/exercises/library.json`. Each imported exercise records `source.dataset`, `source.id`, and `source.license`.

## Considered and not imported

- wger exercise database: exercise data is Creative Commons Attribution-ShareAlike (CC BY-SA 3.0 per its documentation, with per-entry variation per its repository). Share-alike conflicts with keeping `data/` under one license of our choosing. Checked 2026-09-30.
- ExerciseDB: license not verified. Not imported.

## Fonts (bundled with the app, not part of the open data)

- Shippori Mincho, Hanken Grotesk, DM Mono, via the @fontsource packages. Latin and Latin Extended subsets only.
- License: SIL Open Font License 1.1, read from each package's LICENSE file and its package.json ("OFL-1.1").
- Checked: 2026-10-01
