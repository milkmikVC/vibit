import React from 'react';
import { useWorkbenchText } from '../workbenchMessages';
import {
  deriveShortBrandWord,
  type NormalizedLogoPayload,
} from './logoHelpers';
import { LogoLockupGraphic } from './LogoMatrixAndInspector';

interface LogoContextMockupsProps {
  payload: NormalizedLogoPayload;
}

export const LogoContextMockups: React.FC<LogoContextMockupsProps> = ({ payload }) => {
  const { wt } = useWorkbenchText();
  const shortWord = deriveShortBrandWord(payload.brandName);

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {/* Website Top Header & Hero Mockup (.vx-webmock) + Browser Tab (16×16 Favicon) */}
      <div className="flex min-h-[296px] flex-col overflow-hidden rounded-[16px] border border-[#e9ebf0] bg-white md:col-span-2">
        <div
          className="flex h-[42px] items-center justify-between border-b border-[#e9ebf0] bg-[#f5f6f8] px-5 text-[12.5px] text-[#4b5568]"
          title={wt('wb.logo.mockupBrowser')}
        >
          <div className="flex items-center gap-3">
            <span className="tracking-[0.2em] text-[#9eabba]">● ● ●</span>
            <span className="inline-flex items-center gap-2 font-medium text-[#15171d]">
              <LogoLockupGraphic
                lockup="mark"
                colorway="full"
                cells={payload.cells}
                brandName={payload.brandName}
                sizeClass="text-[17px]"
                svgMaxClass="[&>svg]:h-4 [&>svg]:w-4"
              />
              <span>{shortWord}</span>
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#868e9e]">
            {wt('wb.logo.mockupBrowser')}
          </span>
        </div>

        <div className="flex h-[60px] items-center justify-between border-b border-[#e9ebf0] px-7 text-[13px]">
          <LogoLockupGraphic
            lockup="horizontal"
            colorway="full"
            cells={payload.cells}
            brandName={payload.brandName}
            sizeClass="text-[22px]"
            svgMaxClass="[&>svg]:max-h-6 [&>svg]:max-w-[120px]"
          />

          <div className="hidden items-center gap-7 text-[#5c6577] sm:flex">
            <span>Product</span>
            <span>FAQ</span>
          </div>

          <span className="rounded-[10px] bg-[#f3f5f9] px-3 py-1.5 text-[12.5px] font-medium text-[#151923]">
            Download {shortWord}
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-10 text-center">
          <div className="text-[38px] leading-none font-semibold tracking-[-0.055em] text-[#15171d] sm:text-[52px]">
            Design,{' '}
            <em className="font-serif font-normal italic">just vibe it.</em>
          </div>
        </div>
      </div>

      {/* App Squircle Icon Mockup (.vx-appmock) */}
      <div className="flex min-h-[248px] flex-col items-center justify-center gap-5 rounded-[16px] bg-[#f5f6f8] p-6">
        <div className="grid h-[106px] w-[106px] place-items-center rounded-[26px] bg-white shadow-[0_6px_18px_rgba(27,51,85,0.1),inset_0_0_0_1px_rgba(15,26,48,0.05)]">
          <LogoLockupGraphic
            lockup="mark"
            colorway="full"
            cells={payload.cells}
            brandName={payload.brandName}
            sizeClass="text-[58px]"
            svgMaxClass="[&>svg]:h-14 [&>svg]:w-14"
          />
        </div>
        <span className="text-[13.5px] font-medium text-[#4b5568]">
          {wt('wb.logo.mockupAppIcon')}
        </span>
      </div>

      {/* Dark Surface Reversed Mockup (.vx-darkmock) */}
      <div className="flex min-h-[248px] flex-col items-center justify-center gap-5 rounded-[16px] bg-[#192137] p-6 text-white">
        <LogoLockupGraphic
          lockup="horizontal"
          colorway="mono-light"
          cells={payload.cells}
          brandName={payload.brandName}
          sizeClass="text-[54px]"
          svgMaxClass="[&>svg]:max-h-14 [&>svg]:max-w-[220px]"
        />
        <span className="text-[13.5px] font-medium text-white/75">
          {wt('wb.logo.colorway.mono-light')}
        </span>
      </div>
    </section>
  );
};
