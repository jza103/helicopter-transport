# Guide for Claude

@README.md

The README above has the commands and the file map. Use the map to open only the files a task needs. Never read `vendor/three.min.js` or `dist/`; they are large and generated.

## How the code fits together

- Plain JavaScript modules, no framework. three.js is the only library.
- Rules never draw and drawing never decides rules. `flight.js`, `game.js`, `field.js`, `saw.js`, `school.js`, `crew.js`, `missions.js` and `tours.js` run without a browser, which is how the tests fly whole jobs.
- `Game` in `game.js` holds all state. The other rule files are functions that take a `Game`.
- Jobs flown with nothing on the hook, or with their own state, are entries in `FIELD` in `field.js`.
- Units are SI. Every flight number belongs in `tuning.js`.

## When you add something

- A job or mechanic needs a test in `test/game.test.js` and a test flight in `src/scenarios.js`.
- A job with a medal or timer must show the criteria for each medal on screen.
- A tunable number needs a slider in `src/feel.js` with a plain description.
- A new source file needs a row in the README's file map.
- The camera never turns by itself while the player controls it.

## Check

- `npm ci` once, then `npm test` (about 10 seconds).
- While fixing a failure, run only that test: `node --test --test-name-pattern="part of its name"`.
- For anything visible, build and open `dist/helicopter-transport.html` in Playwright. Check desktop, phone upright (390x780) and phone sideways (844x390). `window.heliGame` gives access to the running game.

## Release

1. Raise the version in `src/version.js` and `package.json`.
2. Run `npm run build`, then `npm test`. The build also stamps the version into `index.html`, so commit that file. `dist/` is not committed.
3. `main` is what players get: GitHub Pages serves it at https://jza103.github.io/helicopter-transport/. Jason wants every finished build live without being asked (2026-12-27): once the tests pass, push your branch, open a pull request into `main` and merge it yourself.
4. Check that GitHub deployed your merge commit (`gh api repos/jza103/helicopter-transport/commits/main/check-runs`, the `deploy` run), because cloud threads may not be able to open the page itself. Then send Jason that link and name the version.

A change to documents only needs no new version.
