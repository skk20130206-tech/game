import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
export async function build() {
  let html = await read('game/shell.html');
  const css = await read('game/style.css');
  html = html.replace(/<link[^>]*href="style.css"[^>]*>/, () => `<style>${css}</style>`);
  for (const name of ['motion', 'surface-physics', 'core', 'saves', 'portraits', 'landscape', 'planet-surface', 'flight-model', 'orbital-art', 'space-flight', 'minerals', 'habitat', 'workbench', 'solar-panel', 'beacon', 'relic', 'probe', 'lumi', 'mossling', 'mistmoth', 'renderer-2d', 'surface-camera', 'surface-models', 'surface-world', 'surface-3d', 'tutorial', 'motion-editor', 'mobile', 'app']) {
    const js = await read(`game/${name}.js`);
    if (/<\/script/i.test(js)) throw new Error(`Unsafe closing script tag in ${name}`);
    html = html.replace(`<script src="${name}.js"></script>`, () => `<script>\n${js}\n</script>`);
  }
  await writeFile(new URL('game/play.txt', root), html);
  const patches = await Promise.all(['start-screen-side-ad', 'share-feature', 'adsense-ready'].map(name => read(`patch/${name}.txt`)));
  let preview = html.replace('</body>', () => patches.join('\n') + '\n</body>');
  preview = preview.replace(/<aside class="orbit-ad-rail"[\s\S]*?<\/aside>/, '').replace(/^[\t ]+$/gm, '');
  await writeFile(new URL('index.html', root), preview);
  return { htmlBytes: Buffer.byteLength(html), previewBytes: Buffer.byteLength(preview), rendering: 'Canvas 2D', surfaceRendering: '3D perspective', spaceRendering: '3D perspective' };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await build());
