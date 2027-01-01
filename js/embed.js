// SEEKER ART for other pages. What is exported here stays as it is.
//
//   import { artFor, drawArt } from 'https://theseekergame.github.io/seeker-art/js/embed.js';
//   await drawArt(canvas, artFor(anyText, { format: 'cover' }), { width: 300, height: 300 });
//
// readArt(code)            an art object, or null for anything that is not a code
// writeArt(art)            its code
// artFor(text, options)    the art something has by default, always the same for the same
//                          text; options: format 'cover' | 'face' | 'banner',
//                          pace 'slow' | 'steady' | 'fast' | null
// randomArt({ format })    a new one
// drawArt(canvas, art, { width, height, dpr })   draws it; resolves when it is there
// new ArtMaker({ art, format, onchange })        something to make one with: .el, .art, .code
// FORMATS                  how wide each format is for its height
//
// Pictures have no words; `title`, `by`, and setWords() are taken and do nothing.

export { readArt, writeArt, artFor, randomArt, FORMATS } from './art.js';
export { drawArt } from './studio.js';
export { ArtMaker } from './maker.js';
