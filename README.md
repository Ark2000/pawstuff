# Pawstuff · 猫猫塞塞

[Play in the browser](https://ark2000.github.io/pawstuff/)

![A long white cat squeezes into a basket full of sleeping plush cats](docs/cover.webp)

Cats are liquid, and seven landscapes are full of empty boxes. Drag the long, soft cats into a box until not a single square is left. Whoever lies in a box falls asleep.

There is no way to lose: no clock, no lives and no score. Tap a cat in the box and it hops out again. A cat dropped on top of another one pushes it out. When you are stuck, the game fits a cat for you, and those in the way move out first. Progress stays in the current browser.

## Boxes

Seventy boxes: ten in each landscape, from the daisy meadow to the moonlit bay, for 3 to 9 cats each. All of them can be picked from the start. Cats can be turned: with a tap while they wait, or while dragging with a second finger, the wheel or R. In the first ten boxes, every cat already faces the right way.

`shapes.js` holds the outlines, drawn by hand. `npm run design -- 11 20` finds the cats that fill them. It tries many sets of cats and lets a careful but forgetful player stuff each one again and again, who never takes a cat out. The share of tries that end with a full box tells how hard it is. The set closest to the goal in `ramp.js` wins: from 85 percent in the first box to 1 percent in the last. The first ten were rated without turning. The results are in `levels.json`, one line per box. A new design changes boxes that players may have saved half finished.

`fill.js` holds the rules and the solver behind the helper.

## Build

Pictures, music and the code behind them come from [Pawkit](https://github.com/Ark2000/pawkit), which must lie next to this folder.

```sh
git clone --filter=blob:none --sparse https://github.com/Ark2000/pawkit ../pawkit
git -C ../pawkit sparse-checkout set kit docs
npm ci && npm run build                      # docs/play.js
python ../pawkit/serve.py                    # http://127.0.0.1:8123/pawstuff/
```

GitHub Pages serves `docs/`. Bump the `?v=` numbers in `docs/index.html` when the bundle or the style sheet changes.

The boxes in `docs/boxes` are rendered with Blender. `box.py` reads a JSON list of `{rows, place}`, made from `shapes.js`:

```sh
bash ../pawkit/art/run.sh box.py boxes.json out
python art/boxes.py out
```

## Tests

`npm test` checks every box and the helper without a browser. `play.test.py` plays with a finger in a real one:

```sh
python play.test.py first    # a new player and the whole first box
python play.test.py turn     # cats that turn around
python play.test.py long     # five big boxes, or BOX=59 for one
python play.test.py travel   # from one place to the next, and the last box
python play.test.py tools    # take out, push out, help, reload, languages, keyboard
python play.test.py speed    # frame times on a slowed down processor
python play.test.py sizes    # every box in nine window sizes, or PLACE=5 to 11 for one place
```

A second argument plays another address, such as the live game. `ENGINE=webkit` and `ENGINE=firefox` switch the browser.
