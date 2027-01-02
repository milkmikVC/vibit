import { describe, it, expect } from 'vitest';
import { animatedIconSvg } from './animatedIconSvg.js';
import { validateIconAnimations, type IconAnimation } from './iconAnimations.js';

const svg = '<svg viewBox="0 0 24 24"><path d="M2 2L5 5"/></svg>';
const layer = { frames: [{ at: 0, scale: .75 }, { at: 1 }] };
const hover: IconAnimation = {
  id: 'flip', label: '翻页', trigger: 'hover', durationMs: 500, layers: [layer],
};
const draw = (layers: IconAnimation['layers']) => animatedIconSvg(svg, { ...hover, layers }, 'test');

describe('icon animation data', () => {
  it('limits input to numeric frames and SVG path data, including direct SVG serialization', () => {
    for (const changes of [
      { script: 'alert(1)' }, { durationMs: -1 }, { id: '../bad' }, { trigger: 'load' },
      { layers: [{ ...layer, path: 'M1 0" onclick="bad' }] },
      { layers: [{ origin: [0, Infinity], ...layer }] },
      { layers: [{ frames: [{ at: 0 }, { at: 1, x: NaN }] }] },
      { layers: [{ frames: [{ at: 0 }, { at: .2 }, { at: .2 }, { at: 1 }] }] },
      { layers: [{ frames: [{ at: .1 }, { at: 1 }] }] },
      { layers: [{ path: 'M0 0', frames: [{ at: 0, d: 'M1 2' }, { at: 1 }] }] },
      { layers: [{ path: 'M0 0', frames: [{ at: 0, d: 'M1 2' }, { at: 1, d: 'M1 1;xxx' }] }] },
    ]) {
      expect(() => animatedIconSvg(svg, { ...hover, ...changes } as IconAnimation, 'test')).toThrow();
    }
    expect(() => validateIconAnimations([hover, hover])).toThrow('Duplicate');
    expect(() => validateIconAnimations(Array(17).fill(hover))).toThrow();
    expect(() => draw([{ ...layer, path: 'M1 2', paint: 'cutout' }])).toThrow();
  });

  it('namespaces cutouts and animates path geometry, never inserting user text into markup', () => {
    const paths = draw([
      { path: 'M2 2Z', frames: [{ at: 0, d: 'M2 2Z' }, { at: 1, d: 'M3 4Z' }] },
      { path: 'M5 5Z', paint: 'cutout', ...layer },
    ]);
    expect(paths).toContain('attributeName="d" values="M2 2Z;M3 4Z"');
    expect(paths).toContain('mask="url(#vbitestcut0p1)"');
    expect(animatedIconSvg(svg, { ...hover, label: '<script>bad</script>' }, 'test')).not.toContain('script');
  });

  it('interrupts rather than layering animations for simultaneous entrance, hover and click', () => {
    const click: IconAnimation = { ...hover, trigger: 'click', id: 'confirm' };
    const enter: IconAnimation = { ...hover, trigger: 'enter', id: 'appear' };
    const html = animatedIconSvg(svg, [enter, hover, click], 'nav');
    expect(html).toContain('begin="0s" end="vbinavhit.mouseover;vbinavhit.click"');
    expect(html).toContain('begin="vbinavhit.mouseover" end="vbinavhit.click"');
    expect(html).toContain('begin="vbinavhit.click" end="vbinavhit.mouseover"');
    expect(() => animatedIconSvg(svg, [hover, hover], 'test')).toThrow();
    expect(animatedIconSvg(svg, click, 'test', 'preview')).not.toContain('prefers-reduced-motion');
  });
});
