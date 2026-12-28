# Final Third

A 3D football game that runs in the browser, in the style of the big console football games. All clubs and players are invented. The World Cup mode uses real countries with invented players, and is not connected to any football organisation.

**Play it: https://aainscow.github.io/final-third/**

![A match in the stadium](docs/match.jpg)

## Modes

- **Kick Off**: one match between any two clubs, alone or with a friend on the same computer
- **Manager Career**: pick a club, buy and sell players, bring through youngsters and keep the board happy
- **Player Career**: start at 17 and become a star, controlling one player or the whole team
- **Ultimate XI**: open packs with coins earned in matches, build chemistry and climb ten divisions
- **World Cup**: lead one of 32 countries through the groups and knockouts
- **No Rules**: no fouls, no offside, no referee, plus optional walls, power-ups and low gravity

## Controls

It plays with a keyboard, a controller or touch. The full list is under **Controls** and **Controller** in the main menu. On a keyboard, the basics are:

| Key | With the ball | Without the ball |
| --- | --- | --- |
| WASD or arrows | Move | Move |
| J | Pass | Switch player |
| K | Shoot | Tackle |
| L | Through ball | Slide |
| I | Lob or cross | Keeper comes out |
| Space | Simple skill | Jockey |
| O | Complex skill | |
| Shift | Sprint | Sprint |

## Good to know

- Careers save in your browser, on that device only. Clearing the site's data deletes them.
- Commentary uses your device's own voice. You can switch to captions in Settings.
- If a match runs slowly, turn off **High graphics** in Settings.

## Running it yourself

There is nothing to build. Serve this folder with any web server, for example `python3 -m http.server`, and open the address it prints. The 3D library, [three.js](https://threejs.org) (MIT licence), and the font load from the internet.

## Credits

- Thanks to **Nathan Ainscow** for his input.
- Made with [Claude](https://claude.ai).
