## [0.5.6](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.5...v0.5.6) (2026-12-13)

### Bug Fixes

* left-align difference column in time zone tooltip ([15ba5b8](https://github.com/rapaglaz/vscode-own-clock/commit/15ba5b882e653723558a03abb0155fd281dc86b3))

## [0.5.5](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.4...v0.5.5) (2026-12-13)

### Bug Fixes

* allow one color for all time zone separators ([b598600](https://github.com/rapaglaz/vscode-own-clock/commit/b598600d366d0edd1dcab642091e184d78053348))

### Documentation

* add screenshots of the status bar ([0f38e1f](https://github.com/rapaglaz/vscode-own-clock/commit/0f38e1f4aaa681f237d11c1820b199412f189d52))

## [0.5.4](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.3...v0.5.4) (2026-12-13)

### Performance

* clear cached formatters when settings or system time zone change ([7cab2bc](https://github.com/rapaglaz/vscode-own-clock/commit/7cab2bcd6bb6b36b4d0a7a93ba4f170b8790e694))
* compile clock patterns on configuration changes ([f11c9f7](https://github.com/rapaglaz/vscode-own-clock/commit/f11c9f7ce25e21b9a5f1734e3f0e3e28ac84de2f))
* reduce repeated configuration processing ([1c32ec4](https://github.com/rapaglaz/vscode-own-clock/commit/1c32ec4c4c90f15fc747790ab692a5708b0e07a3))
* reuse zoned date parts for UTC offsets ([dd952b4](https://github.com/rapaglaz/vscode-own-clock/commit/dd952b42cfc3cc5871b46ff3d7233b21eccac27f))
* share time zone calculations across clock tooltips ([f2194a2](https://github.com/rapaglaz/vscode-own-clock/commit/f2194a2f73675ac7aff0d4a84d537cdff865e1dc))

## [0.5.3](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.2...v0.5.3) (2026-12-13)

### Bug Fixes

* handle failed clipboard and editor operations ([f8e757d](https://github.com/rapaglaz/vscode-own-clock/commit/f8e757d741820a07acb31bdce735d82659921689))
* keep calendar dates consistent across locales ([25a8abb](https://github.com/rapaglaz/vscode-own-clock/commit/25a8abbcac55a94d902fc9fff112e2c03fc63338))
* refresh clock when the system time zone changes ([992779a](https://github.com/rapaglaz/vscode-own-clock/commit/992779ae357a88857628e46df2674cc4a0d0467f))
* validate theme color identifiers ([c50ce7c](https://github.com/rapaglaz/vscode-own-clock/commit/c50ce7cca4da34582dec74ca2286f6c4fa1f98ee))

## [0.5.2](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.1...v0.5.2) (2026-12-13)

### Documentation

* align documentation with extension behavior ([219af18](https://github.com/rapaglaz/vscode-own-clock/commit/219af18fe7cdd7bba262ce6fee751aa1bf25d91e))

## [0.5.1](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.0...v0.5.1) (2026-12-13)

### Bug Fixes

* **ui:** make the time zone comparison table full width ([1ffe755](https://github.com/rapaglaz/vscode-own-clock/commit/1ffe7555be0eb348c7c881d831da3d30939bf6d2))
* **ui:** restore clock icon size and align time zone tooltips ([f766318](https://github.com/rapaglaz/vscode-own-clock/commit/f766318629445095cd8e41f971800a4f8c7c09b9))

## [0.5.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.4.0...v0.5.0) (2026-12-13)

### Features

* add time zones to the status bar ([#15](https://github.com/rapaglaz/vscode-own-clock/issues/15)) ([a1df82e](https://github.com/rapaglaz/vscode-own-clock/commit/a1df82e491532dacd239de128b2ccddd232f0bf8))

## [0.4.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.3.0...v0.4.0) (2026-12-13)

### Features

* add week start, rfc3339 preset, copy format and toggle ([#13](https://github.com/rapaglaz/vscode-own-clock/issues/13)) ([bc5d87d](https://github.com/rapaglaz/vscode-own-clock/commit/bc5d87d05c077fba817a96a48c0e88cc011a5522))

## [0.3.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.2.0...v0.3.0) (2026-12-13)

### Features

* add an optional icon to the status bar item ([#11](https://github.com/rapaglaz/vscode-own-clock/issues/11)) ([9cea61e](https://github.com/rapaglaz/vscode-own-clock/commit/9cea61e2c2c8aee308e5fb57028fc932caea11fc))

## [0.2.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.1.0...v0.2.0) (2026-12-12)

### Features

* add month calendar and a new layout of the tooltip ([#9](https://github.com/rapaglaz/vscode-own-clock/issues/9)) ([19b2cfe](https://github.com/rapaglaz/vscode-own-clock/commit/19b2cfe7acc10100d9eedaa11c7a17890d2e730f))

## [0.1.0](https://github.com/rapaglaz/vscode-own-clock/releases/tag/v0.1.0) (2026-12-12)

### Features

* add click action setting and a label for screen readers ([#6](https://github.com/rapaglaz/vscode-own-clock/issues/6)) ([c69a1f4](https://github.com/rapaglaz/vscode-own-clock/commit/c69a1f48d32139e801637b90c7b89ddde8d0a08f))
* add command to insert date and time at the cursor ([#4](https://github.com/rapaglaz/vscode-own-clock/issues/4)) ([472c4ee](https://github.com/rapaglaz/vscode-own-clock/commit/472c4eec9a47fd2462e8dc7f166dcac8d4e013c4))
* add time zone of the clock and more time zones in the tooltip ([#5](https://github.com/rapaglaz/vscode-own-clock/issues/5)) ([c3e1d83](https://github.com/rapaglaz/vscode-own-clock/commit/c3e1d832dc00646c907f57fe7ce20cb3634fc52d))
* show date and time in the status bar ([#1](https://github.com/rapaglaz/vscode-own-clock/issues/1)) ([cbbe7c4](https://github.com/rapaglaz/vscode-own-clock/commit/cbbe7c43fecd4a71340209c44ac3270985dbd456))

### Bug Fixes

* apply alignment and priority without a window reload ([#3](https://github.com/rapaglaz/vscode-own-clock/issues/3)) ([a092a83](https://github.com/rapaglaz/vscode-own-clock/commit/a092a834c1a2ab52dfc30b1d89a03a8b4061f7a4))
* set the initial version for the first release with git-cliff ([#7](https://github.com/rapaglaz/vscode-own-clock/issues/7)) ([5aa8ce2](https://github.com/rapaglaz/vscode-own-clock/commit/5aa8ce2b92ddfac0939960d80885a6dc524c97ac))

