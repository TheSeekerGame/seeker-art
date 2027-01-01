# SEEKER ART

Covers, profile pictures, and banners for music.

**https://theseekergame.github.io/seeker-art/**

One button makes another picture. A picture is a link: `?a=a2.ck3v9q2xmz` is all there is of it, and it looks the same for everyone who opens it.

## How it works

- Everything begins as a place in 3D: slabs, silos, ramps, rigs, canyons, basalt, broken walls, smoke, tar, ice, and more. They are written as code. There are no image files, models, or textures.
- A view of it is drawn into buffers: what is where, which way it faces, how far it is, the light, the shadow.
- A style makes a picture of them: fog, a studio, ink, engraving, stipple, a photocopy, chalk, flat shapes, an x-ray.
- A layout puts one to three pictures on a sheet, each of its own model and style.
- Effects go over it in order: sorted pixels, folds, dust, dew, plastic wrap.
- Taste is a list of rules in [`js/taste.js`](js/taste.js): what goes with what, and what never does.

There are never words on a picture. Now and then there are signs, made on a grid, that mean nothing.

## On other pages

[`js/embed.js`](js/embed.js) is one file for other pages, and [SEEKER SPACE](https://theseekergame.github.io/seeker-space/) draws its pictures with it.

```js
import { artFor, drawArt, ArtMaker } from 'https://theseekergame.github.io/seeker-art/js/embed.js';

drawArt(canvas, artFor('any text', { format: 'cover' }), { width: 300, height: 300 });

const maker = new ArtMaker({ format: 'face', onchange: (art, code) => console.log(code) });
document.body.append(maker.el);
```

- `readArt(code)` and `writeArt(art)` go between a code and a picture. What is not a code is `null`.
- `artFor(text, { format, pace })` is the picture a text has of its own. `format` is `cover`, `face`, or `banner`; `pace` is `slow`, `steady`, `fast`, or nothing.
- `randomArt({ format })` is another one.
- `drawArt(canvas, art, { width, height, dpr })` draws it. Call it for as many as you like.

A code never changes its picture. The lists in the code only grow, and what would change a picture gets a new number in front.

## Run it

```bash
npm start
npm test
```

There is nothing to build and nothing to install.

## Yes or no

[`/rate/`](https://theseekergame.github.io/seeker-art/rate/) asks about one cover after another and keeps the answers in the browser. Its results copy as text, and `node tools/votes.mjs votes.txt sheets/` counts what was liked and draws it on sheets. That is what the taste is tuned by.

## License

AGPL-3.0. The pictures are yours.
