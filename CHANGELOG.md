## [0.14.4](https://github.com/rapaglaz/vscode-own-clock/compare/v0.14.3...v0.14.4) (2027-01-02)

### Bug Fixes

* clarify the work hours texts in the tooltip ([#67](https://github.com/rapaglaz/vscode-own-clock/issues/67)) ([a1b4fec](https://github.com/rapaglaz/vscode-own-clock/commit/a1b4fec03c7030ee9ece2086074d13cc752138ed))

## [0.14.3](https://github.com/rapaglaz/vscode-own-clock/compare/v0.14.2...v0.14.3) (2026-12-31)

### Documentation

* add color samples to the palette table ([#63](https://github.com/rapaglaz/vscode-own-clock/issues/63)) ([5795195](https://github.com/rapaglaz/vscode-own-clock/commit/5795195cf64447d7087d7f640dcb0ebd611c66ae))
* move the detailed reference from the README to docs ([#64](https://github.com/rapaglaz/vscode-own-clock/issues/64)) ([57c7c32](https://github.com/rapaglaz/vscode-own-clock/commit/57c7c32dc56422882f38e2f061be130e9833b1d7))

## [0.14.2](https://github.com/rapaglaz/vscode-own-clock/compare/v0.14.1...v0.14.2) (2026-12-23)

### Bug Fixes

* accept years outside 0000-9999 in the timestamp converter ([f67525a](https://github.com/rapaglaz/vscode-own-clock/commit/f67525a412e0a80eafd170229b499d9cee88200e))

## [0.14.1](https://github.com/rapaglaz/vscode-own-clock/compare/v0.14.0...v0.14.1) (2026-12-23)

### Bug Fixes

* accept offsets with seconds in the timestamp converter ([8381f44](https://github.com/rapaglaz/vscode-own-clock/commit/8381f449fbfba771dd371cf12c0b9d5f09bb9150))

### Documentation

* clarify the calendar highlight and converter labels ([5a34702](https://github.com/rapaglaz/vscode-own-clock/commit/5a34702a079d31b4aa23ef52239583148f4870ee))

## [0.14.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.13.0...v0.14.0) (2026-12-23)

### Features

* add a timestamp converter ([8af9cab](https://github.com/rapaglaz/vscode-own-clock/commit/8af9cab3c818880ec83260733b08c424f00f587b))

## [0.13.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.12.3...v0.13.0) (2026-12-23)

### Features

* highlight today in the tooltip calendar with a background ([cca608c](https://github.com/rapaglaz/vscode-own-clock/commit/cca608c348e77a56b764f1bbb3f2113381e76174))
* require VS Code 1.139 ([6ca5cef](https://github.com/rapaglaz/vscode-own-clock/commit/6ca5cefc3a602c7ff926467863e17a426ec44233))

## [0.12.3](https://github.com/rapaglaz/vscode-own-clock/compare/v0.12.2...v0.12.3) (2026-12-23)

### Bug Fixes

* cancel adding a time zone when the settings scope changes ([8e5abb3](https://github.com/rapaglaz/vscode-own-clock/commit/8e5abb382b421416ffb8f75359fd0af5dad60b60))
* keep shared work hours consistent across clock changes ([6cac8d7](https://github.com/rapaglaz/vscode-own-clock/commit/6cac8d70896e689a3e7e0432d3022790cb667c7f))
* recheck missing shared hours at each zone's local midnight ([37779a9](https://github.com/rapaglaz/vscode-own-clock/commit/37779a9a2dfd1c8149c0370945c2097bc66f308a))

## [0.12.2](https://github.com/rapaglaz/vscode-own-clock/compare/v0.12.1...v0.12.2) (2026-12-22)

### Bug Fixes

* announce the shared work hours to screen readers ([58f9c99](https://github.com/rapaglaz/vscode-own-clock/commit/58f9c99764dcacf768fb6d9fc93e8eb8976a7b24))
* hide the weekday of shared work hours that already started ([1516e6b](https://github.com/rapaglaz/vscode-own-clock/commit/1516e6b46ff06cc401e593041b9176fa504478a7))

## [0.12.1](https://github.com/rapaglaz/vscode-own-clock/compare/v0.12.0...v0.12.1) (2026-12-22)

### Bug Fixes

* keep the order of Arabic times in the shared work hours ([40be89f](https://github.com/rapaglaz/vscode-own-clock/commit/40be89f4ba17a271a8eab92196f196dccceb5697))
* keep the weekday before the shared work hours ([69e8d4a](https://github.com/rapaglaz/vscode-own-clock/commit/69e8d4a19b2ff3610b6d2867e54beda7917b090b))

### Documentation

* explain how screen readers reach the shared work hours ([c22efb1](https://github.com/rapaglaz/vscode-own-clock/commit/c22efb1db307e21748260f50a42091440c678a8a))
* show the shared work hours in the README image ([4bb9617](https://github.com/rapaglaz/vscode-own-clock/commit/4bb96171663656c9e05ec60150236a3082bcc565))
* show the shared work hours in the Tokyo screenshots ([b0ea159](https://github.com/rapaglaz/vscode-own-clock/commit/b0ea159edd9ce6c434a431c7ebb982ea9493fdd7))

## [0.12.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.11.4...v0.12.0) (2026-12-22)

### Features

* show shared work hours in the tooltip ([ef9a111](https://github.com/rapaglaz/vscode-own-clock/commit/ef9a1111e737245b60bf03ab31a8e539c93c9c5b))

## [0.11.4](https://github.com/rapaglaz/vscode-own-clock/compare/v0.11.3...v0.11.4) (2026-12-15)

### Documentation

* simplify the description of the separator color ([530acbf](https://github.com/rapaglaz/vscode-own-clock/commit/530acbfb7ab027aa1f49616ec5896da3b66294c8))

## [0.11.3](https://github.com/rapaglaz/vscode-own-clock/compare/v0.11.2...v0.11.3) (2026-12-15)

### Bug Fixes

* keep the time zones when the active editor changes ([ac3e334](https://github.com/rapaglaz/vscode-own-clock/commit/ac3e3341c6254c3153eda26601c6b5e375517a55))

## [0.11.2](https://github.com/rapaglaz/vscode-own-clock/compare/v0.11.1...v0.11.2) (2026-12-15)

### Features

* use the zone color in the tooltip header ([24eca96](https://github.com/rapaglaz/vscode-own-clock/commit/24eca963db28c0de37261de7a9a911bc6839a00d))

## [0.11.1](https://github.com/rapaglaz/vscode-own-clock/compare/v0.11.0...v0.11.1) (2026-12-15)

### Features

* add showLabel to hide the label of a time zone ([2801f97](https://github.com/rapaglaz/vscode-own-clock/commit/2801f97214b827ff4e3e600c5eca1f81bbda4f2f))

## [0.11.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.10.1...v0.11.0) (2026-12-15)

### Features

* **BREAKING** add a color palette and remove inheritance between colors ([8f118c5](https://github.com/rapaglaz/vscode-own-clock/commit/8f118c5a1df5dcd61b691c1749d97f6503c89f8e))
  Time zones, separators and the tooltip no longer use the color of the clock. An empty color uses the default of the setting. In light themes, a palette color or a theme color ID also applies without the setting with the suffix "Light".
* add a dimmed default separator between time zones ([096888c](https://github.com/rapaglaz/vscode-own-clock/commit/096888c51599214debdb6c84e8418de7485a4bf3))
* enlarge the date in the tooltip header ([b03dbac](https://github.com/rapaglaz/vscode-own-clock/commit/b03dbaca5dc04213a1bd868969aef08ac3514389))
* widen the gap between label and time of a time zone ([10acdb9](https://github.com/rapaglaz/vscode-own-clock/commit/10acdb99516c1462dde980b2e77a9e50570ad7d1))

### Documentation

* update the README images with the color palette ([2f0c596](https://github.com/rapaglaz/vscode-own-clock/commit/2f0c596bf497c26fc9f12880efbd79507372b78f))
* update the README images with the new separators and gaps ([a41e463](https://github.com/rapaglaz/vscode-own-clock/commit/a41e463bbbe5a6debe4ac89d344f7919f9869e55))

## [0.10.1](https://github.com/rapaglaz/vscode-own-clock/compare/v0.10.0...v0.10.1) (2026-12-15)

### Documentation

* add screenshots of the theme colors ([6238d24](https://github.com/rapaglaz/vscode-own-clock/commit/6238d24377c456e840d82f2dd5115fc2fb63edea))
* show dark and light themes in the README image ([e15e2f2](https://github.com/rapaglaz/vscode-own-clock/commit/e15e2f2743ba4b0617f6b1eafbe9d77dec4cd85d))

## [0.10.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.9.1...v0.10.0) (2026-12-15)

### Features

* **BREAKING** add separate colors for light themes ([451e166](https://github.com/rapaglaz/vscode-own-clock/commit/451e1661a4bc2223c81a815b1dd9117fd0347bd5))
  The existing color settings apply only to dark themes. Set the matching setting with the suffix "Light" to use a color in light themes.

## [0.9.1](https://github.com/rapaglaz/vscode-own-clock/compare/v0.9.0...v0.9.1) (2026-12-15)

### Bug Fixes

* remove the globe icon from the time zone table ([1f0f0d5](https://github.com/rapaglaz/vscode-own-clock/commit/1f0f0d5f273c19175aaa076c0a80b658552bd088))

## [0.9.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.8.0...v0.9.0) (2026-12-15)

### Features

* describe the extension in its display name ([df98563](https://github.com/rapaglaz/vscode-own-clock/commit/df985639bbbaabba54efaae4a17c4a2fa4909b8e))
* show work hours as a presence dot in the tooltip ([13a3c51](https://github.com/rapaglaz/vscode-own-clock/commit/13a3c5169d7b0131a39651d602045783c2b6d794))

### Documentation

* show the work hours dots in the README image ([c7d6744](https://github.com/rapaglaz/vscode-own-clock/commit/c7d6744cfe1e78b270ebb7aa868ecc8a56fb508e))

## [0.8.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.7.2...v0.8.0) (2026-12-14)

### Features

* copy the time of a zone from the status bar and the tooltip ([97dfa7f](https://github.com/rapaglaz/vscode-own-clock/commit/97dfa7f3626551367f8b608d81156c160d4551e8))
* remove the click hint from the tooltip ([bace580](https://github.com/rapaglaz/vscode-own-clock/commit/bace580017d6242b8fa7fa214abaa39005f7eafd))
* **BREAKING** show each time zone only once ([ee765b8](https://github.com/rapaglaz/vscode-own-clock/commit/ee765b8945dda4368cde36909f0cea3fea7da1ef))
  Duplicate entries in ownClock.timeZones are ignored. Only the first entry for a zone takes effect, and an entry for the main clock's zone is not shown in the status bar.

### Bug Fixes

* add a bottom margin to the tooltip ([27f2c26](https://github.com/rapaglaz/vscode-own-clock/commit/27f2c26624aa9e0160d43e9f48c0e08cce2550d1))

### Documentation

* align the height of the README screenshots ([7d8759a](https://github.com/rapaglaz/vscode-own-clock/commit/7d8759a8bda8ef7d33ff2e624d70c45b28e413a9))
* rebuild the README image with a transparent background ([fde49ea](https://github.com/rapaglaz/vscode-own-clock/commit/fde49ea22b28ecd93f83d23f292061a91ce0d8ed))
* remove the migration note for the 0.6.0 zone settings ([7dd5f0f](https://github.com/rapaglaz/vscode-own-clock/commit/7dd5f0f9fcbd6001e4b942060cf6225b2d598876))
* show the clock variants and the tooltip in one README image ([fbfa9dd](https://github.com/rapaglaz/vscode-own-clock/commit/fbfa9dd9e9744827cd4863bf55054a0ae3eee516))

## [0.7.2](https://github.com/rapaglaz/vscode-own-clock/compare/v0.7.1...v0.7.2) (2026-12-14)

### Bug Fixes

* inherit the main clock color for all time zone separators ([20e1af1](https://github.com/rapaglaz/vscode-own-clock/commit/20e1af1e4bf4fe91d21320869c4d5844d7950de4))

## [0.7.1](https://github.com/rapaglaz/vscode-own-clock/compare/v0.7.0...v0.7.1) (2026-12-14)

### Bug Fixes

* robust zone commands, UTC fallback and breaking changes in the changelog ([#30](https://github.com/rapaglaz/vscode-own-clock/issues/30)) ([7643fde](https://github.com/rapaglaz/vscode-own-clock/commit/7643fde029c0e748197045348b71b8111a06b231))

## [0.7.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.6.0...v0.7.0) (2026-12-14)

### Features

* **BREAKING** manage all time zones in one ownClock.timeZones list ([7aab0db](https://github.com/rapaglaz/vscode-own-clock/commit/7aab0db84a7ad574de8c01fcbf60fbbc65cb7236))
  ownClock.statusBarTimeZones and ownClock.extraTimeZones are removed and have no effect. Move their entries to ownClock.timeZones, with "showInStatusBar": false for former extra time zones.

## [0.6.0](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.8...v0.6.0) (2026-12-13)

### Features

* add Unix timestamp pattern tokens X and x ([6010386](https://github.com/rapaglaz/vscode-own-clock/commit/60103867254bb50da5e0eda18d09afada7b08a43))
* copy and insert date and time from the clicked zone ([c1927a2](https://github.com/rapaglaz/vscode-own-clock/commit/c1927a2af1e183170671db9cf04793fe2dcfc15f))
* support vscode.dev and github.dev ([cbb286b](https://github.com/rapaglaz/vscode-own-clock/commit/cbb286b508cba1ef58bf6645177235b78280deec))

### Documentation

* use pnpm dlx for the web extension smoke test ([36c3169](https://github.com/rapaglaz/vscode-own-clock/commit/36c3169f0e4f84efaff45ec17724f3ad341832e8))

## [0.5.8](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.7...v0.5.8) (2026-12-13)

### Bug Fixes

* preserve month suffixes in Japanese and Chinese patterns ([8cce893](https://github.com/rapaglaz/vscode-own-clock/commit/8cce893722002fb068131d2c293835f8e7dc8e5d))
* prevent empty date output from clearing user content ([cb60512](https://github.com/rapaglaz/vscode-own-clock/commit/cb605122eebf7a6bc130be257f3a0a95b8ab8d27))
* refresh the clock soon after sleep or a clock jump ([8695566](https://github.com/rapaglaz/vscode-own-clock/commit/8695566775e7894cc1e93931f1caee00d1f34598))
* show current IANA names for renamed system time zones ([20c6e76](https://github.com/rapaglaz/vscode-own-clock/commit/20c6e7600b1e6b2262e789562ee9444ebecbdb1c))
* turn CSS color names into hex colors instead of no color ([09221be](https://github.com/rapaglaz/vscode-own-clock/commit/09221be1c29612bd86c73e7139caaf761a313fb6))

## [0.5.7](https://github.com/rapaglaz/vscode-own-clock/compare/v0.5.6...v0.5.7) (2026-12-13)

### Bug Fixes

* allow date insertion when format persistence fails ([54592fe](https://github.com/rapaglaz/vscode-own-clock/commit/54592fe02c861c80029cc698a540f7475f062822))
* preserve configured time zone names in clock labels ([e930a3a](https://github.com/rapaglaz/vscode-own-clock/commit/e930a3af4abc250dcd5f14bf200fe27cdbd7b060))
* preserve configured time zone names in tooltips ([1082615](https://github.com/rapaglaz/vscode-own-clock/commit/10826154eab784d1652e02c08e30103d5f93d51f))
* prevent skipped clock updates across tick boundaries ([6694d49](https://github.com/rapaglaz/vscode-own-clock/commit/6694d49d369b5b2a1dc1f72fe496cf0f7c8ea8b1))
* recover clock scheduling after render failures ([20e1a29](https://github.com/rapaglaz/vscode-own-clock/commit/20e1a2918b86c9b6a7a0a9140a9c53ff0fffecfc))

### Performance

* cache calendar rendering by local date ([1df9129](https://github.com/rapaglaz/vscode-own-clock/commit/1df91298cf2bdb9ca5365ce43cc6ed566a445016))
* reuse resolved date and time formatting options ([284cfac](https://github.com/rapaglaz/vscode-own-clock/commit/284cfac002408549c4c0472819920a0f56643f7c))
* reuse status bar items across appearance changes ([01d5cfc](https://github.com/rapaglaz/vscode-own-clock/commit/01d5cfc775b9b0f08818c0625440fc9ee3f6d800))
* skip clock updates for command-only settings ([b4c59cd](https://github.com/rapaglaz/vscode-own-clock/commit/b4c59cdcecb620dd5a6d44a585ace1fba56bc1b0))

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

