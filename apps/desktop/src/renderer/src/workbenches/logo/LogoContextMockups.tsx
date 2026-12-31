import React from 'react';
import { Icon } from '@iconify/react';
import { useWorkbenchText } from '../workbenchMessages';
import {
  pickBestMockupSvg,
  type NormalizedLogoPayload,
} from './logoHelpers';

interface LogoContextMockupsProps {
  payload: NormalizedLogoPayload;
}

const InlineSvgSlot: React.FC<{
  svg: string;
  fallbackText: string;
  className?: string;
}> = ({ svg, fallbackText, className = '' }) => {
  if (!svg) {
    return (
      <span className={`inline-flex items-center justify-center font-semibold ${className}`}>
        {fallbackText}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center [&>svg]:h-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:max-w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};

export const LogoContextMockups: React.FC<LogoContextMockupsProps> = ({ payload }) => {
  const { wt } = useWorkbenchText();

  const faviconSvg = pickBestMockupSvg(
    payload,
    ['favicon', 'mark'],
    ['full', 'mono-dark', 'mono-light'],
  );
  const appIconLightSvg = pickBestMockupSvg(
    payload,
    ['mark', 'favicon'],
    ['full', 'mono-dark'],
  );
  const appIconDarkSvg = pickBestMockupSvg(
    payload,
    ['mark', 'favicon'],
    ['mono-light', 'full'],
  );
  const navbarLightSvg = pickBestMockupSvg(
    payload,
    ['horizontal', 'wordmark', 'mark'],
    ['full', 'mono-dark'],
  );
  const navbarDarkSvg = pickBestMockupSvg(
    payload,
    ['horizontal', 'wordmark', 'mark'],
    ['mono-light', 'full'],
  );

  const initial = (payload.brandName.trim().charAt(0) || 'B').toUpperCase();
  const domainSlug =
    payload.brandName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 18) || 'brand';

  return (
    <section className="space-y-3.5">
      <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[#151923]">
        <Icon icon="lucide:eye" className="h-4 w-4 text-[#2864eb]" />
        <span>{wt('wb.logo.mockupsTitle')}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* (a) Browser Tab 16×16 Favicon Bar */}
        <div className="flex flex-col justify-between rounded-[15px] bg-[#f5f6f8] p-4">
          <div className="mb-3 text-[11px] font-semibold tracking-wider text-[#707784] uppercase">
            {wt('wb.logo.mockupBrowser')}
          </div>

          <div className="overflow-hidden rounded-[12px] border border-[#e3e6ee] bg-[#e9ecf2] text-[#15171d] shadow-2xs">
            <div className="flex items-center gap-2 px-3 pt-2">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              </div>

              <div className="ml-1 flex max-w-[196px] items-center gap-2 rounded-t-[9px] bg-white px-3 py-1.5 shadow-2xs">
                <InlineSvgSlot
                  svg={faviconSvg}
                  fallbackText={initial}
                  className="h-4 w-4 shrink-0 text-[10px] text-[#2864eb]"
                />
                <span className="truncate text-[11.5px] font-medium text-[#15171d]">
                  {payload.brandName} — Studio
                </span>
              </div>
            </div>

            <div className="border-t border-black/5 bg-white px-3 py-2">
              <div className="flex items-center gap-1.5 rounded-[7px] bg-[#f3f5f9] px-2.5 py-1 font-mono text-[10.5px] text-[#687285]">
                <Icon icon="lucide:lock" className="h-2.5 w-2.5 text-[#197045]" />
                <span>https://{domainSlug}.design</span>
              </div>
            </div>
          </div>
        </div>

        {/* (b) macOS / iOS Squircle App Icon */}
        <div className="flex flex-col justify-between rounded-[15px] bg-[#f5f6f8] p-4">
          <div className="mb-3 text-[11px] font-semibold tracking-wider text-[#707784] uppercase">
            {wt('wb.logo.mockupAppIcon')}
          </div>

          <div className="flex items-center justify-around gap-3 rounded-[12px] bg-white px-3 py-3.5 shadow-[inset_0_0_0_1px_#e9ebf0]">
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-white p-3 text-[#2864eb] shadow-[0_6px_18px_rgba(27,51,85,0.12),inset_0_0_0_1px_rgba(15,23,42,0.08)]">
                <InlineSvgSlot
                  svg={appIconLightSvg}
                  fallbackText={initial}
                  className="h-9 w-9 text-[18px]"
                />
              </div>
              <span className="text-[10.5px] text-[#707784]">64pt Light</span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <div className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-[#192137] p-3 text-white shadow-[0_8px_20px_rgba(15,23,42,0.28),inset_0_0_0_1px_rgba(255,255,255,0.12)]">
                <InlineSvgSlot
                  svg={appIconDarkSvg}
                  fallbackText={initial}
                  className="h-9 w-9 text-[18px]"
                />
              </div>
              <span className="text-[10.5px] text-[#707784]">64pt Dark</span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-[11px] bg-white p-2 text-[#2864eb] shadow-[0_3px_10px_rgba(27,51,85,0.1),inset_0_0_0_1px_rgba(15,23,42,0.08)]">
                <InlineSvgSlot
                  svg={appIconLightSvg}
                  fallbackText={initial}
                  className="h-6 w-6 text-[13px]"
                />
              </div>
              <span className="text-[10.5px] text-[#707784]">40pt Dock</span>
            </div>
          </div>
        </div>

        {/* (c) Website Top Navbar (Light & Dark Mode) */}
        <div className="flex flex-col justify-between rounded-[15px] bg-[#f5f6f8] p-4">
          <div className="mb-3 text-[11px] font-semibold tracking-wider text-[#707784] uppercase">
            {wt('wb.logo.mockupNavbar')}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-[10px] bg-white px-3 py-2 text-[#15171d] shadow-[inset_0_0_0_1px_#e9ebf0]">
              <div className="flex h-6 max-w-[120px] items-center">
                <InlineSvgSlot
                  svg={navbarLightSvg}
                  fallbackText={payload.brandName}
                  className="h-5 text-[12px]"
                />
              </div>
              <div className="flex items-center gap-2.5 text-[10.5px] text-[#687285]">
                <span>Product</span>
                <span>Docs</span>
                <span className="rounded-[6px] bg-[#2864eb] px-2 py-0.5 font-semibold text-white">
                  Download
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[#192137] px-3 py-2 text-[#f5f7fb] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]">
              <div className="flex h-6 max-w-[120px] items-center">
                <InlineSvgSlot
                  svg={navbarDarkSvg}
                  fallbackText={payload.brandName}
                  className="h-5 text-[12px]"
                />
              </div>
              <div className="flex items-center gap-2.5 text-[10.5px] text-[#98a4bc]">
                <span>Product</span>
                <span>Docs</span>
                <span className="rounded-[6px] bg-[#2864eb] px-2 py-0.5 font-semibold text-white">
                  Download
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
