import { StoreError } from './storeError.js';
import { checkIconAnimation, type IconAnimation, type IconAnimationLayer } from './iconAnimations.js';

/** Only the existing approved SVG supplies markup. Animation inputs are numbers or validated path data.
 * SVG's own timeline supports pause/seek and survives offline canvas sync without a script runtime.
 */
export function animatedIconSvg(
  svg: string,
  animation: IconAnimation | IconAnimation[],
  instance: string,
  mode: 'preview' | 'canvas' | 'export' = 'canvas',
): string {
  const clips = Array.isArray(animation) ? animation : [animation];
  for (const clip of clips) checkIconAnimation(clip);
  const triggers = clips.map(clip => mode === 'canvas' ? clip.trigger : 'enter');
  if (!clips.length || new Set(triggers).size !== clips.length) {
    throw new StoreError(400, 'Bind one icon animation per trigger on a canvas slot.');
  }
  const start = /^<svg\b(?:[^"'>]|"[^"]*"|'[^']*')*>/i.exec(svg.trim())?.[0];
  if (!start || !/<\/svg\s*>$/i.test(svg.trim())) throw new StoreError(400, 'An approved SVG is required.');
  const content = svg.trim().slice(start.length).replace(/<\/svg\s*>$/i, '');
  const view = /\bviewBox\s*=\s*["']([^"']+)["']/i.exec(start)?.[1]?.trim().split(/[\s,]+/).map(Number);
  const [x = 0, y = 0, width = 24, height = 24] = view?.length === 4 && view.every(Number.isFinite) ? view : [0, 0, 24, 24];
  const bounds = `x="${x}" y="${y}" width="${width}" height="${height}"`;
  const uid = 'vbi' + instance.replace(/[^a-zA-Z0-9]/g, '');
  function draw(layer: IconAnimationLayer, timing: string): string {
    const { frames, path, paint, strokeWidth, origin } = layer;
    const [ox, oy] = origin ?? [x + width / 2, y + height / 2];
    const times = frames.map(f => f.at).join(';');
    const easing = frames.slice(1).map(() => '0.36 0 0.22 1').join(';');
    const options = `${timing} keyTimes="${times}" calcMode="spline" keySplines="${easing}"`;
    const tween = (key: string, values: (string | number)[]) =>
      `<animate attributeName="${key}" values="${values.join(';')}" ${options}/>`;
    const transform = (type: string, values: (string | number)[], body: string) =>
      `<g><animateTransform attributeName="transform" type="${type}" values="${values.join(';')}" ${options}/>${body}</g>`;
    const color = paint === 'cutout' ? 'black' : paint === 'accent' ? 'var(--icon-accent, currentColor)' : 'currentColor';
    const stroke = paint === 'stroke' || strokeWidth ? color : 'none';
    const morph = frames[0]?.d ? tween('d', frames.map(f => f.d!)) : '';
    let node = path
      ? `<path d="${path}" fill="${paint === 'stroke' ? 'none' : color}" fill-rule="evenodd" stroke="${stroke}" stroke-width="${strokeWidth ?? 1.5}" stroke-linecap="round" stroke-linejoin="round">${morph}</path>`
      : `<use href="#${uid}base"/>`;
    if (frames.some(f => f.opacity !== undefined)) {
      node = '<g>' + tween('opacity', frames.map(f => f.opacity ?? 1)) + node + '</g>';
    }
    if (frames.some(f => f.scale !== undefined)) {
      const scaled = transform('scale', frames.map(f => f.scale ?? 1), `<g transform="translate(${-ox} ${-oy})">${node}</g>`);
      node = `<g transform="translate(${ox} ${oy})">${scaled}</g>`;
    }
    if (frames.some(f => f.rotate !== undefined)) {
      node = transform('rotate', frames.map(f => `${f.rotate ?? 0} ${ox} ${oy}`), node);
    }
    if (frames.some(f => f.x !== undefined || f.y !== undefined)) {
      node = transform('translate', frames.map(f => `${f.x ?? 0} ${f.y ?? 0}`), node);
    }
    return node;
  }
  const events = triggers.map(t => t === 'enter' ? '0s' : uid + (t === 'click' ? 'hit.click' : 'hit.mouseover'));
  let idle = '';
  let effects = '';
  for (const [i, animation] of clips.entries()) {
    // A new interaction interrupts the current one, including its temporary hiding of the static art.
    const interrupt = events.filter(event => event !== '0s' && event !== events[i]).join(';');
    const end = interrupt ? ` end="${interrupt}"` : '';
    const timing = `begin="${events[i]}"${end} dur="${animation.durationMs}ms" fill="remove"`;
    let drawing = '';
    for (const [index, layer] of animation.layers.entries()) {
      const node = draw(layer, timing);
      if (layer.paint !== 'cutout') {
        drawing += node;
      } else {
        const id = uid + 'cut' + i + 'p' + index;
        drawing = `<mask id="${id}" maskUnits="userSpaceOnUse" ${bounds} mask-type="luminance"><rect ${bounds} fill="white" stroke="none"/>${node}</mask><g mask="url(#${id})">${drawing}</g>`;
      }
    }
    idle += `<set attributeName="display" to="none" ${timing}/>`;
    effects += `<g id="${uid}fx${i}" display="none"><set attributeName="display" to="inline" ${timing}/>${drawing}</g>`;
  }
  const selectors = clips.map((_, i) => '#' + uid + 'fx' + i).join(',');
  const reduction = mode === 'preview' ? '' :
    `<style>@media (prefers-reduced-motion:reduce){#${uid}still{display:inline!important}${selectors}{display:none!important}}</style>`;
  const hit = triggers.every(t => t === 'enter') ? '' : `<rect id="${uid}hit" ${bounds} fill="transparent" stroke="none"/>`;
  return start + reduction +
    `<g id="${uid}still">${idle}<g id="${uid}base">${content}</g></g>` +
    effects + hit + '</svg>';
}
