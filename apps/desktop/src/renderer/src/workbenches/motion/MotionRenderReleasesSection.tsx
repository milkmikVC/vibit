import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import { Button } from '../../components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { useI18n } from '../../i18n';
import { formatMotionBytes } from './motionModelHelpers';
import type { MotionThreeVersionRenderModel } from './motionTypes';

export interface MotionRenderReleasesSectionProps {
  renderModel: MotionThreeVersionRenderModel;
  locked: boolean;
  busy: boolean;
  getPreviewAssetUrl: (relPath: string) => string;
  onPinRelease: (jobId: string | undefined, label: string) => Promise<void>;
  onRestoreRelease: (releaseId: string, label: string) => Promise<void>;
}

export const MotionRenderReleasesSection: React.FC<MotionRenderReleasesSectionProps> = ({
  renderModel,
  locked,
  busy,
  getPreviewAssetUrl,
  onPinRelease,
  onRestoreRelease,
}) => {
  const { t } = useI18n();
  const [pinPopoverOpen, setPinPopoverOpen] = useState(false);
  const [pinLabelDraft, setPinLabelDraft] = useState('');
  const [restorePopoverId, setRestorePopoverId] = useState<string | null>(null);

  const succeededJob = renderModel.lastSucceeded?.job ?? null;

  return (
    <>
      {/* Section 2: Recent Output (`最近成片`) */}
      <section
        data-render-version="last-succeeded"
        className="shrink-0 border-b border-slate-900/[0.06] py-[15px]"
      >
        <div className="mb-[11px] text-[13px] font-[620] tracking-[-0.005em] text-[#151923]">
          {t('motion.renderSecRecent')}
        </div>
        <div className="pl-2.5">
          {!succeededJob ? (
            <div className="text-[11.5px] text-[#858ea0]">{t('motion.renderLastEmpty')}</div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-[10.5px] bg-[#eef1f7] px-3 py-2.5">
              <div className="min-w-0">
                <b className="block truncate text-[12px] font-semibold text-[#171d28]">
                  {succeededJob.outputRelPath?.split('/').pop() ||
                    `${succeededJob.format.toUpperCase()}`}
                </b>
                <small className="mt-0.5 block truncate font-mono text-[10.5px] text-[#828b9d] tabular-nums">
                  rev #{succeededJob.revision} · {succeededJob.width}×{succeededJob.height} ·{' '}
                  {formatMotionBytes(succeededJob.outputBytes)}
                </small>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {succeededJob.outputRelPath ? (
                  <a
                    href={getPreviewAssetUrl(succeededJob.outputRelPath)}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-[27px] items-center gap-1 rounded-[7.5px] bg-white px-2.5 text-[11.5px] font-[570] text-[#222b3c] shadow-[0_1px_2px_rgba(15,26,48,0.06),inset_0_0_0_1px_rgba(15,23,42,0.06)] transition-colors hover:text-[#2864eb]"
                  >
                    <Icon icon="heroicons:arrow-down-tray" className="h-3 w-3" />
                    <span>{t('motion.renderDownloadShort')}</span>
                  </a>
                ) : null}

                {!renderModel.lastSucceeded?.isPinnedAsRelease ? (
                  <Popover
                    open={pinPopoverOpen}
                    onOpenChange={(open) => {
                      if (open) {
                        setPinLabelDraft(`v${succeededJob.revision}-${succeededJob.format}`);
                      }
                      setPinPopoverOpen(open);
                    }}
                  >
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        disabled={locked || busy}
                        className="inline-flex h-[27px] cursor-pointer items-center rounded-[7.5px] bg-white px-2 text-[11.3px] font-[550] text-[#384255] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.07)] hover:text-[#2864eb]"
                      >
                        {t('motion.renderPinShort')}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-68 space-y-2.5 rounded-[12px] p-3">
                      <div className="text-[12px] font-[620] text-[#151923]">
                        {t('motion.renderPinReleaseBtn')}
                      </div>
                      <input
                        type="text"
                        value={pinLabelDraft}
                        placeholder={t('motion.renderReleaseLabelPlaceholder')}
                        onChange={(e) => setPinLabelDraft(e.target.value)}
                        className="h-[31px] w-full rounded-[8.5px] bg-[#f3f5f9] px-2.5 text-[12px] text-[#151923] outline-none focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb]"
                      />
                      <div className="flex justify-end gap-1.5">
                        <Button variant="ghost" size="xs" onClick={() => setPinPopoverOpen(false)}>
                          {t('common.cancel')}
                        </Button>
                        <Button
                          variant="primary"
                          size="xs"
                          disabled={!pinLabelDraft.trim() || busy}
                          onClick={() => {
                            const label = pinLabelDraft.trim();
                            setPinPopoverOpen(false);
                            void onPinRelease(succeededJob.jobId, label);
                          }}
                        >
                          {t('common.save')}
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Historical Delivery Releases (`历史交付版本`) */}
      <section className="shrink-0 py-[15px]">
        <div className="mb-[11px] text-[13px] font-[620] tracking-[-0.005em] text-[#151923]">
          {t('motion.renderSecReleases')}
        </div>
        <div className="flex flex-col gap-1.5 pl-2.5">
          {renderModel.releases.length === 0 ? (
            <p className="text-[11.5px] leading-relaxed text-[#858ea0]">
              {t('motion.renderReleasesEmpty')}
            </p>
          ) : (
            renderModel.releases.map((rel) => (
              <div
                key={rel.releaseId}
                className="flex items-center justify-between gap-2 rounded-[9.5px] bg-[#eef1f7] px-[11px] py-2"
              >
                <div className="min-w-0">
                  <b className="block truncate text-[11.8px] font-[570] text-[#1c2331]">
                    {rel.label}
                  </b>
                  <small className="mt-0.5 block truncate font-mono text-[10.5px] text-[#858ea0] tabular-nums">
                    rev #{rel.revision}
                    {rel.format ? ` · ${rel.format}` : ''}
                    {rel.sizeBytes ? ` · ${formatMotionBytes(rel.sizeBytes)}` : ''}
                  </small>
                </div>

                <Popover
                  open={restorePopoverId === rel.releaseId}
                  onOpenChange={(open) => setRestorePopoverId(open ? rel.releaseId : null)}
                >
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      disabled={locked || busy}
                      className="inline-flex h-6 shrink-0 cursor-pointer items-center rounded-[6.5px] bg-white px-[8.5px] text-[11px] font-[540] text-[#384255] shadow-[inset_0_0_0_1px_rgba(15,26,48,0.07)] transition-all hover:text-[#2864eb] hover:shadow-[inset_0_0_0_1px_#2864eb] disabled:opacity-45"
                    >
                      {t('motion.renderRestoreShort')}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-68 space-y-2.5 rounded-[12px] p-3">
                    <p className="text-[12px] leading-relaxed text-[#151923]">
                      {t('motion.renderRestoreConfirm', {
                        label: rel.label,
                        rev: rel.revision,
                      })}
                    </p>
                    <div className="flex justify-end gap-1.5">
                      <Button variant="ghost" size="xs" onClick={() => setRestorePopoverId(null)}>
                        {t('common.cancel')}
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        disabled={busy || locked}
                        onClick={() => {
                          setRestorePopoverId(null);
                          void onRestoreRelease(rel.releaseId, rel.label);
                        }}
                      >
                        {t('motion.renderRestoreBtn')}
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
};
