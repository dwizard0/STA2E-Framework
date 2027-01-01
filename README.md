# STA2E Framework for MapTool

A Star Trek Adventures 2nd Edition framework for MapTool, by Dustin Freeman. It rolls tasks, tracks Momentum and Threat, runs characters and starships through combat, and lets players act from their phones.

![A task roll with the ship assisting, ready to spend Momentum](docs/images/roll-result.png)

## Download and install

Get the files from the [latest release](https://github.com/dwizard0/STA2E-Framework/releases/latest):

- `STA2e.mtlib`: the add-on.
- `STA2e-TokenTypes.mtprops`: the STA2e Character and STA2e Ship token types.
- `STA2e-Remote.mtlib` and `STA2e-Relay.zip`: optional, for remote play.

Import the token types into your campaign, add the add-on library, then type `/sta` in MapTool chat. [INSTALL.md](INSTALL.md) has the details, importing from the character builder and updating. Back up your campaign before updating.

Built for MapTool 1.13 or newer. It's played in the author's sessions on current MapTool; not every release in between has been checked.

## Features

- **Tasks:** attribute and department, focus, Difficulty with GM modifiers, bought dice, Determination, assists (banked from other players' windows), the ship's assist die and Reserve Power, opposed rolls, Succeed at Cost and complications.
- **Momentum and Threat:** shared pools that every window keeps in step, Momentum spends after a roll, and banking what's left.
- **Characters:** Stress and Fatigue, Injuries with Protection, and Avoid Injury. A hit character's owner gets the choice to avoid or accept the Injury in their own window.
- **NPCs:** Personal Threat for Notable and Major NPCs, spent first on their own dice, complications and avoiding Injury and refilled each scene; allied NPCs who pay like player characters.
- **Reputation and awards:** Reputation rolls at the end of a mission, with Acclaim and Reprimands to spend; Reputation in place of a department for social tasks; the Starfleet awards and the Exploration Guide's, each usable once per mission. The window offers them where they apply: Star Cross and the Surgeons' Decoration on the roll, the Legion of Honor and Daystrom Award on a success, the Karagite Order when hit.
- **Starships:** shields with their shaken and breach thresholds, Resistance, weapons with damage worked out, breaches, critical damage and destruction, Shaken results, Reroute Power, Evasive Action and Attack Pattern, repairs, ramming.
- **Extended tasks, challenges and consequences**, with breakthroughs and setbacks, key tasks, and time limits.
- **Importing** characters and starships from the [STA character builder](https://sta.bcholmes.org/): drop its MapTool token export on the map and the window sets it up. Foundry VTT JSON works too.
- **GM tools:** Start Mission, End Scene (with Dying and Stun Injuries checked first), a turn tracker that ends "until your next turn" effects, Reputation rolls, Difficulty modifiers, settings for house rules, and a hover stat sheet on every STA2e token.

| Character | Starship |
| --- | --- |
| ![The Character tab: Stress, focuses, talents and awards](docs/images/character.png) | ![The Ship tab: shields, systems and breaches](docs/images/ship.png) |

## Remote play

<img src="docs/images/player-page.png" alt="The player page on a phone" width="260" align="right">

`STA2e-Remote.mtlib` lets players roll, assist, fire the ship's weapons, use their bridge actions and awards, work on extended tasks and challenges, answer hits, track Stress and Determination, and chat as their characters from a web page on any phone or computer. The GM's MapTool runs every command through the STA 2E add-on, so rolls land in MapTool chat as usual.

It needs the relay (`api.php` and the player page), installed on a PHP web server: download `STA2e-Relay.zip` from the release, or see [src/STA2e-Relay](src/STA2e-Relay/README.md). Then follow the [remote add-on instructions](src/STA2e-Remote/README.md).

The remote add-on's default server address is `https://wizardsgate.net/sta-remote/api.php`. That isn't a promise of public relay access: use a relay you're allowed to use.

<br clear="right">

## Source and maintenance

| Location | Purpose |
| --- | --- |
| `src/STA2e/` | Core add-on source (1.12.1) |
| `src/STA2e-Remote/` | Remote add-on source (0.9.4) |
| `src/STA2e-Relay/` | Relay server (`api.php`) and player page for the remote add-on (relay version 4) |
| `src/STA2e-TokenTypes/` | Campaign property package source |
| `dist/` | Installable MapTool packages, built from `src/` |
| `tools/build.py` | Package builder and source/package consistency check |
| `tools/sync_shared.py` | Copies the shared code (rules, action data, operations, the window's core and the mock MapTool) from the core page into the remote page and the preview |
| `tools/check_syntax.js` | Checks that the pages stay within the JavaScript MapTool's browser runs (ES2017) |
| `tools/release_notes.py`, `release-notes/` | Release notes for each tag |
| `tests/` | Rules and operations tests (Node), end-to-end tests of both pages and the relay (Playwright), and checks in real MapTool (`tests/maptool/`) |
| `STA2e-preview.html` | The add-on's window with sample characters, for trying it in any browser |

Edit source under `src/`, run `python tools/sync_shared.py` and `python tools/build.py`, and commit both the source and the updated packages. `npm test` runs the syntax check and the tests; GitHub runs them on every push and pull request. [CONTRIBUTING.md](CONTRIBUTING.md) covers the workflow and releases.

Found a bug or a rule that isn't handled? [Open an issue](https://github.com/dwizard0/STA2E-Framework/issues/new/choose).

## License and attribution

The code is released under the [MIT License](LICENSE). Star Trek, Star Trek Adventures and their names, rules and other material belong to their respective owners. This is an unofficial fan project, not endorsed by them.
