import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LOCALE_STORAGE_KEY,
  createTweakLayerState,
  toArtifactTweakState,
  type CommentItem,
  type SupportedLocale,
} from '@antielement/shared';
import '../lib/icons';
import { I18nProvider } from '../i18n';
import type { SelectedElementInfo } from '../lib/styleOverrides';
import { CanvasCapsuleToolbar } from '../shell/CanvasCapsuleToolbar';
import { FullWindowView } from './FullWindowView';
import { NotesDrawer } from './NotesDrawer';
import {
  resolveLinkedColorDisplay,
  type ExtendedComputedElementStyles,
} from './PropertiesAppearanceSections';
import { PropertiesDrawer } from './PropertiesDrawer';
import { TooltipProvider } from './ui/tooltip';

const originalWindow = (globalThis as { window?: unknown }).window;

afterEach(() => {
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
  vi.restoreAllMocks();
});

function renderWithLocale(element: React.ReactElement, locale: SupportedLocale = 'en'): string {
  (globalThis as { window?: unknown }).window = {
    innerWidth: 1440,
    innerHeight: 900,
    location: { href: 'http://localhost/' },
    localStorage: {
      getItem: (key: string) => (key === LOCALE_STORAGE_KEY ? locale : null),
      setItem: () => {},
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  return renderToStaticMarkup(
    React.createElement(I18nProvider, null, React.createElement(TooltipProvider, null, element)),
  );
}

const SAMPLE_SELECTION: SelectedElementInfo = {
  frameId: 'hero',
  selector: '#cta-btn',
  label: 'button#cta-btn',
  tagName: 'button',
  elementKind: 'text-box',
  text: 'Get Started',
  hasOverrides: false,
  isLocked: false,
  rect: { left: 100, top: 120, width: 160, height: 44 },
  anchor: { kind: 'element', frameId: 'hero', selector: '#cta-btn', xRatio: 0.5, yRatio: 0.5 },
  styles: {
    fontFamily: 'Inter, sans-serif',
    fontSize: '14px',
    fontWeight: '600',
    fontStyle: 'normal',
    textDecoration: 'none',
    lineHeight: '1.4',
    letterSpacing: '0em',
    textAlign: 'center',
    color: '#ffffff',
    backgroundColor: '#111318',
    borderColor: '#111318',
    borderWidth: '0px',
    borderRadius: '10px',
    opacity: '1',
    display: 'inline-flex',
    width: '160px',
    height: '44px',
    padding: '10px 18px',
    margin: '0px',
    gap: '8px',
  },
};

describe('Stage 2 PropertiesDrawer, Linked Color Display, Capsule Toolbar & NotesDrawer', () => {
  it('renders TweaksPanel directly when !selection and renders Element | Tweaks tab switch when selection exists', () => {
    const tweaksProps = {
      tweakState: toArtifactTweakState(
        createTweakLayerState(
          { menuDuration: 160, radius: 10 },
          { menuDuration: 240 },
          '2026-12-29T10:00:00.000Z',
        ),
      ),
      onSetTweaks: vi.fn(),
      onResetTweaks: vi.fn(),
      onResolveConflict: vi.fn(),
      onDismissDeletedConflict: vi.fn(),
      onReplay: vi.fn(),
    };

    const noSelectionHtml = renderWithLocale(
      <PropertiesDrawer
        selection={null}
        saveState="idle"
        saveError={null}
        workspaceFonts={[]}
        pageFonts={[]}
        systemFonts={[]}
        tweaks={tweaksProps}
        onApplyStyle={vi.fn()}
        onResetElement={vi.fn()}
        onRetrySave={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(noSelectionHtml).not.toContain('No Element Selected');
    expect(noSelectionHtml).toContain('data-tweak-key="menuDuration"');
    expect(noSelectionHtml).toContain('1 modified');

    const elementTabHtml = renderWithLocale(
      <PropertiesDrawer
        selection={SAMPLE_SELECTION}
        saveState="idle"
        saveError={null}
        workspaceFonts={[]}
        pageFonts={[]}
        systemFonts={[]}
        tweaks={tweaksProps}
        preferredTab="element"
        onApplyStyle={vi.fn()}
        onResetElement={vi.fn()}
        onRetrySave={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(elementTabHtml).toContain('role="tablist"');
    expect(elementTabHtml).toContain('Element');
    expect(elementTabHtml).toContain('Tweaks');
    expect(elementTabHtml).toContain('Get Started');
    expect(elementTabHtml).toContain('rounded-[18px]');
    expect(elementTabHtml).toContain('bg-white');
    expect(elementTabHtml).toContain('ae-drawer-in');
    expect(elementTabHtml).toContain('pl-2.5');
    expect(elementTabHtml).toContain('bg-[#f3f5f9]');
    expect(elementTabHtml.indexOf('Layout')).toBeLessThan(elementTabHtml.indexOf('Typography'));
    expect(elementTabHtml.indexOf('Typography')).toBeLessThan(elementTabHtml.indexOf('Appearance'));

    const tweaksTabHtml = renderWithLocale(
      <PropertiesDrawer
        selection={SAMPLE_SELECTION}
        saveState="idle"
        saveError={null}
        workspaceFonts={[]}
        pageFonts={[]}
        systemFonts={[]}
        tweaks={tweaksProps}
        preferredTab="tweaks"
        onApplyStyle={vi.fn()}
        onResetElement={vi.fn()}
        onRetrySave={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(tweaksTabHtml).toContain('role="tablist"');
    expect(tweaksTabHtml).toContain('data-tweak-key="menuDuration"');
  });

  it('enforces Linked Palette Color Display Rule: shows linked badge for var(--...) or linked palette swatch, and ONLY #HEX for standalone custom hex', () => {
    const palette = [
      { name: '--brand-primary', hex: '#2864eb', label: 'Brand Primary' },
      { name: '--ink-primary', hex: '#151923', label: 'Ink Primary' },
    ];

    // 1. Direct CSS var(--...) -> linked token
    const directVar = resolveLinkedColorDisplay({
      value: 'var(--brand-primary)',
      colorTokens: palette,
    });
    expect(directVar.isLinked).toBe(true);
    expect(directVar.tokenDisplayLabel).toBe('Brand Primary');
    expect(directVar.swatchHex).toBe('#2864EB');

    // 2. Matching palette swatch without raw hex override -> linked token
    const swatchMatch = resolveLinkedColorDisplay({
      value: '#2864eb',
      colorTokens: palette,
      hasRawHexOverride: false,
    });
    expect(swatchMatch.isLinked).toBe(true);
    expect(swatchMatch.tokenName).toBe('--brand-primary');

    // 3. Manual raw #HEX override (even if matching a palette color or having tokenVar) -> standalone #HEX ONLY
    const manualOverride = resolveLinkedColorDisplay({
      value: '#2864eb',
      tokenVar: 'var(--brand-primary)',
      colorTokens: palette,
      hasRawHexOverride: true,
    });
    expect(manualOverride.isLinked).toBe(false);
    expect(manualOverride.tokenDisplayLabel).toBeNull();
    expect(manualOverride.hexDisplay).toBe('#2864EB');

    // 4. Custom unlinked #HEX -> standalone #HEX ONLY
    const standaloneCustom = resolveLinkedColorDisplay({
      value: '#ff5a36',
      colorTokens: palette,
    });
    expect(standaloneCustom.isLinked).toBe(false);
    expect(standaloneCustom.tokenDisplayLabel).toBeNull();
    expect(standaloneCustom.hexDisplay).toBe('#FF5A36');

    // 5. SSR check in PropertiesDrawer: linked color vs custom standalone #HEX
    const linkedStyles: ExtendedComputedElementStyles = {
      ...SAMPLE_SELECTION.styles,
      color: '#151923',
      colorVar: 'var(--ink-primary)',
      backgroundColor: '#ff5a36',
      borderColor: 'transparent',
      colorTokens: palette,
      hasRawColorOverride: { backgroundColor: true },
    };
    const inspectorHtml = renderWithLocale(
      <PropertiesDrawer
        selection={{ ...SAMPLE_SELECTION, styles: linkedStyles }}
        saveState="idle"
        saveError={null}
        workspaceFonts={[]}
        pageFonts={[]}
        systemFonts={[]}
        onApplyStyle={vi.fn()}
        onResetElement={vi.fn()}
        onRetrySave={vi.fn()}
        onClose={vi.fn()}
      />,
      'zh-CN',
    );
    expect(inspectorHtml).toContain('data-color-mode="linked-token"');
    expect(inspectorHtml).toContain('data-linked-token="--ink-primary"');
    expect(inspectorHtml).toContain('Ink Primary');
    expect(inspectorHtml).toContain('data-color-mode="custom-hex"');
    expect(inspectorHtml).toContain('value="#FF5A36"');
    expect(inspectorHtml).not.toContain('Brand Primary</span>');
  });

  it('renders bottom-centered floating CanvasCapsuleToolbar matching Overview (04) and Single-Frame (08/09/21) 1:1', () => {
    const overviewHtml = renderWithLocale(
      <CanvasCapsuleToolbar
        artifactDetail={
          {
            kind: 'html',
            id: 'art',
            title: '首页',
          } as unknown as React.ComponentProps<typeof CanvasCapsuleToolbar>['artifactDetail']
        }
        isDesignSystem={false}
        isArtifactLocked={false}
        frames={[
          { id: 'desktop', title: '首页 · 桌面端', width: 1440, height: 900 },
          { id: 'mobile', title: '移动端', width: 390, height: 844 },
        ]}
        focusedFrameId={null}
        activeFrameLabel="首页 · 桌面端"
        canvasViewMode="overview"
        singleFitMode="fill"
        playingFrameId={null}
        toolMode="interact"
        onSelectToolMode={vi.fn()}
        zoom={0.56}
        historyCounts={{ undo: 1, redo: 0 }}
        onHistoryAction={vi.fn()}
        onSendCanvasCommand={vi.fn()}
      />,
      'zh-CN',
    );
    expect(overviewHtml).toContain('全部画板');
    expect(overviewHtml).not.toContain('网格总览');
    expect(overviewHtml).toContain('56%');
    expect(overviewHtml).not.toContain('填充');
    expect(overviewHtml).toContain('bg-[#2864eb]');

    const singleHtml = renderWithLocale(
      <CanvasCapsuleToolbar
        artifactDetail={
          {
            kind: 'html',
            id: 'art',
            title: '首页',
          } as unknown as React.ComponentProps<typeof CanvasCapsuleToolbar>['artifactDetail']
        }
        isDesignSystem={false}
        isArtifactLocked={false}
        frames={[
          { id: 'desktop', title: '首页 · 桌面端', width: 1440, height: 900 },
          { id: 'mobile', title: '移动端', width: 390, height: 844 },
        ]}
        focusedFrameId="desktop"
        activeFrameLabel="首页 · 桌面端"
        canvasViewMode="single"
        singleFitMode="fit"
        playingFrameId={null}
        toolMode="interact"
        onSelectToolMode={vi.fn()}
        zoom={1}
        historyCounts={{ undo: 1, redo: 0 }}
        onHistoryAction={vi.fn()}
        onSendCanvasCommand={vi.fn()}
      />,
      'zh-CN',
    );
    expect(singleHtml).toContain('首页 · 桌面端');
    expect(singleHtml).toContain('填充');
    expect(singleHtml).toContain('适应');
    expect(singleHtml.indexOf('填充')).toBeLessThan(singleHtml.indexOf('适应'));
    expect(singleHtml).toContain('aria-label="演示原型"');
    expect(singleHtml).not.toContain('>演示<');
    expect(singleHtml).toContain('bg-[#2864eb]');
  });

  it('renders floating white rounded NotesDrawer matching 09 · 画布评论 1:1', () => {
    const sampleComments: CommentItem[] = [
      {
        id: 'c-1',
        artifactId: 'art',
        anchor: { frameId: 'desktop', label: 'Hero CTA', xRatio: 0.4, yRatio: 0.3 },
        body: '把主按钮圆角调到 10px',
        replies: [{ body: '次按钮也同步', createdAt: '2026-12-31T08:31:00.000Z' }],
        status: 'open',
        createdAt: '2026-12-31T08:30:00.000Z',
        updatedAt: '2026-12-31T08:30:00.000Z',
      },
    ];
    const html = renderWithLocale(
      <NotesDrawer
        projectId="proj"
        projectName="Vibit"
        artifactId="art"
        artifactTitle="vibit 官网"
        comments={sampleComments}
        showOpen={true}
        showResolved={false}
        highlightedCommentId="c-1"
        onClose={vi.fn()}
        onToggleShowOpen={vi.fn()}
        onToggleShowResolved={vi.fn()}
        onSelectComment={vi.fn()}
        onToggleCommentStatus={vi.fn()}
        onDeleteComment={vi.fn()}
        onReplyOrCreate={vi.fn()}
      />,
      'zh-CN',
    );
    expect(html).toContain('rounded-[18px]');
    expect(html).toContain('bg-white');
    expect(html).toContain('vibit 官网 · 1 条待处理');
    expect(html).toContain('未解决');
    expect(html).toContain('已解决');
    expect(html).toContain('复制给 AI');
    expect(html).toContain('Hero CTA');
    expect(html).toContain('次按钮也同步');
    expect(html).toContain('标为已解决');
    expect(html).toContain('↵ 发送');
    expect(html).toContain('补充批注或修改要求…');
  });

  it('hydrates vendorScripts in FullWindowView playing context and renders Replay button in header', () => {
    const html = renderWithLocale(
      <FullWindowView
        artifactId="proj/hero"
        frameId="hero-frame"
        frameTitle="Hero Frame"
        frameWidth={1440}
        frameHeight={900}
        html={
          '<!doctype html><html><head><script data-ae-lib="motion"></script></head><body><section data-ae-frame="hero-frame">Hi</section></body></html>'
        }
        vendorScripts={{ motion: 'window.Motion = { ok: true };' }}
        fitMode="fill"
        onFitModeChange={vi.fn()}
        onExit={vi.fn()}
        onDownload={vi.fn()}
      />,
    );

    expect(html).toContain('aria-label="Replay entrance animations"');
    expect(html).toContain('window.Motion = { ok: true };');
    expect(html).toContain('data-ae-context=&quot;playing&quot;');
  });
});
