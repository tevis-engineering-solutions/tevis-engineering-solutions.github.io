/*
 * print-text.js: the lettering in the 3D scene. Drawn on the page, because a worker does not
 * have the page's fonts, and handed to the scene as plain pixels.
 */

/** The name on a printer. */
export function badge(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.font = '800 74px Montserrat, Arial, sans-serif'; g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, 128, 50);
  return c;
}

/** A word as a grid of ink, 0 to 255, with where each letter ends. */
export function wordRaster(text) {
  const px = 90, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const font = '800 ' + px + 'px Montserrat, "Arial Black", Arial, sans-serif';
  g.font = font;
  const wide = [...text].map((ch) => g.measureText(ch).width + 4), total = wide.reduce((a, b) => a + b, 0);
  c.width = Math.ceil(total + 60); c.height = Math.ceil(px * 1.5);
  g.font = font; g.textBaseline = 'middle';
  // How far the letters reach above and below the middle: more than a plain capital for \u00cb or Q.
  const reach = g.measureText(text), up = Math.max(px * 0.37, reach.actualBoundingBoxAscent - px * 0.04 + 1), dn = Math.max(px * 0.37, reach.actualBoundingBoxDescent + px * 0.04 + 1);
  g.fillStyle = '#fff'; g.filter = 'blur(2px)';
  let x0 = 30; const edges = [];
  [...text].forEach((ch, i) => { g.fillText(ch, x0, c.height / 2 + px * 0.04); x0 += wide[i]; edges.push(x0); });
  const rgba = g.getImageData(0, 0, c.width, c.height).data, data = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4 + 3];
  return { text, data, w: c.width, h: c.height, scale: Math.min(2.25 / total, 1.25 / px), total, up, dn, edges };
}
