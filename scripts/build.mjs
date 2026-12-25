import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
export async function build() {
  let html = await read('game/shell.html');
  const css = await read('game/style.css');
  html = html.replace(/<link[^>]*href="style.css"[^>]*>/, () => `<style>${css}</style>`);
  for (const name of ['motion', 'core', 'saves', 'portraits', 'landscape', 'planet-surface', 'flight-model', 'orbital-art', 'space-flight', 'renderer-2d', 'tutorial', 'motion-editor', 'mobile', 'app']) {
    const js = await read(`game/${name}.js`);
    if (/<\/script/i.test(js)) throw new Error(`Unsafe closing script tag in ${name}`);
    html = html.replace(`<script src="${name}.js"></script>`, () => `<script>\n${js}\n</script>`);
  }
  await writeFile(new URL('game/play.txt', root), html);
  const patches = await Promise.all(['start-screen-side-ad', 'share-feature', 'adsense-ready'].map(name => read(`patch/${name}.txt`)));
  let preview = html.replace('</body>', () => patches.join('\n') + '\n</body>');
  preview = preview.replace(/<aside class="orbit-ad-rail"[\s\S]*?<\/aside>/, '').replace(/^[\t ]+$/gm, '');
  const ironOre = (await read('assets/iron-ore-base64.txt')).trim();
  preview = preview.replace('<head>', () => '<head><script>window.OrbitIronOreSource="data:image/png;base64,' + ironOre + '";</script>');
  await writeFile(new URL('index.html', root), preview);
  return { htmlBytes: Buffer.byteLength(html), previewBytes: Buffer.byteLength(preview), rendering: 'Canvas 2D', spaceRendering: '3D perspective' };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await build());
