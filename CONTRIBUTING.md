# Contributing

Tools and tasks are managed with [mise](https://mise.jdx.dev). The versions are pinned in `mise.toml`, so that CI and your terminal use the same toolchain.

## Setup

```sh
mise install
mise run install
```

## Tasks

| Task                         | Description                                                              |
| ---------------------------- | ------------------------------------------------------------------------ |
| `mise run check`             | Check formatting and types, run unit tests, build and verify the package |
| `mise run typecheck`         | Check types with tsc                                                     |
| `mise run test`              | Run the unit tests with Vitest                                           |
| `mise run build`             | Bundle the extension with esbuild (production)                           |
| `mise run pack`              | Build and verify the `.vsix` package                                     |
| `mise run format:check`      | Check formatting with Prettier                                           |
| `mise run format:write`      | Format files with Prettier                                               |
| `mise run changelog:preview` | Print the notes of the next release                                      |

`mise tasks ls` lists all tasks. `pnpm run test:watch` runs Vitest in watch mode.

`mise run pack` uses `unzip` to check archive integrity, the exact file list and the contents of the manifest and runtime assets against the build. `mise run check` runs this task, so CI and releases run it too. Update `scripts/verify-vsix.mjs` when changing the files shipped in the extension.

A pre-push hook runs `mise run check` when a push updates `main`, because a direct push bypasses the required CI check. Pushes of other branches and tags skip it.

`pnpm run watch` rebuilds the development bundles, manifest and assets in `dist/extension` when their inputs change. Restart the watcher after changing the `main` or `browser` entry in `package.json` or the build scripts. Reload the Extension Development Host to pick up a new build.

## Extension Host tests

Run `pnpm run test:host` to build the extension and test it in the minimum VS Code version declared in `engines.vscode`. The first run downloads VS Code into `.vscode-test/`. The test uses a separate profile with other installed extensions disabled. It checks activation, the default format, command registration, toggling and date insertion in an untitled editor.

On headless Linux, use `xvfb-run -a pnpm run test:host`. CI runs the host test separately after `mise run check`. It reuses the production build.

## Web extension smoke test

Run these commands from the repository root. The second command downloads the web host and starts a local server. Open the printed URL in a browser.

```sh
pnpm run build
pnpm dlx @vscode/test-web --quality stable --browser none --extensionDevelopmentPath dist/extension --testRunnerDataDir .vscode-test/web
```

1. Check that the clock appears in the status bar and shows its tooltip on hover.
2. Click the clock, grant clipboard access if prompted, and paste into an untitled editor. With default settings the pasted time should match the clock.
3. Run **Own Clock: Toggle Clock**, reload the page and check that the clock stays hidden. Run the command again to show it.
4. Run **Own Clock: Insert Date and Time**, choose **Custom format…** and enter `HH:mm:ss`. Reload and check that the custom format input remembers the pattern.

## Clock benchmark

Run `pnpm run bench` to build the production bundle and measure scheduled updates with 0, 2 and 10 additional clocks. The main clock uses UTC and the Polish locale. Minute runs use the `time` preset. Second runs use `rfc3339` on the main clock and keep additional clocks at minute precision.

After 100 warm-up ticks per scenario, the script collects 300 minute samples or 3,000 second samples. Second samples exclude full-minute refreshes. The table shows the median and 95th percentile in microseconds and the final combined UTF-8 size of the tooltip strings.

Use `OWN_CLOCK_BENCH_WORK_HOURS=09:00-17:00 pnpm run bench` to measure the same updates with work hours enabled.

Compare several runs on the same machine with the same Node and ICU versions. The script simulates the VS Code API and time. It measures synchronous extension work only, excluding timer latency, communication with VS Code and UI rendering. Tooltip bytes measure text size, not heap usage.

## Structure

- `src/extension.ts` activates the extension and registers commands and listeners.
- `src/config/` reads and normalizes settings and selects the scope for time zone edits.
- `src/date-time/` handles formatting, calendar calculations and time zone data.
- `src/status-bar/` manages clock items, tick scheduling, icons, colors and tooltips.
- `src/commands/` handles copy, insert, timestamp conversion, Add Time Zone and Remove Time Zone.
- `*.spec.ts` files are next to the source.

Edit the settings schema in `manifest/settings.json` and the commands, menus, colors and icons in
`manifest/contributes.json`, not in `package.json`. The build adds the time zone choices from
`src/date-time/time-zone-territories.ts` and assembles the extension in `dist/extension/`, including
the generated manifest, bundle and assets. Both F5 and `mise run pack` use this directory.

## Debugging

Press F5 ("Run Extension"). The launch configuration builds the extension with a development bundle and source map and opens a new VS Code window with only this extension. After a change, restart with Ctrl+Shift+F5 (Cmd+Shift+F5 on macOS), which builds again.

## Release

The merge of a release pull request publishes the extension. `mise run release:prepare` creates this pull request. It requires a clean working tree on `main` at the same commit as `origin/main`.

Requirements:

- A GPG key for signed commits and tags (`git commit -S`, `git tag -s`).
- The GitHub CLI with a login (`gh auth login`).

```sh
mise run release:prepare   # on main: release branch, version, CHANGELOG.md, pull request
```

git-cliff computes the next version from the commits. To set the version by hand, pass it as an argument, for example for the first release:

```sh
mise run release:prepare v0.1.0
```

After the merge, the Release workflow runs the checks, creates the tag and the GitHub Release and publishes to the Marketplace. The release commit `chore(release): vX.Y.Z` must be the last commit of the push to `main`, and its version must match `package.json`.

### Manual release

If the merge did not create the tag, for example because the workflow did not start, push a signed tag by hand. It starts the same workflow. The release commit must still be the last commit on `main`:

```sh
git switch main && git pull --ff-only
mise run release:tag
```

The task stops if the tag exists already.

### Failed and broken releases

If the workflow fails, re-run its failed job. You can also start the workflow by hand with the existing tag, for example after a fix of the workflow itself.

Releases are immutable: GitHub locks the tag and the `.vsix` file, and a version tag cannot be used again. Fix a broken release with a new version. Only a manual tag has a GPG signature. For every release, GitHub signs an attestation for the tag, the commit and the `.vsix` file:

```sh
gh release verify v1.2.3
gh release verify-asset v1.2.3 own-clock-1.2.3.vsix
```
