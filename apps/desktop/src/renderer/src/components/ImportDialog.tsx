import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import type { ArtifactKind, ImportArtifactInput, ProjectManifest } from '@antielement/shared';
import { useI18n } from '../i18n';
import { sanitizeErrorForUser } from '../lib/errorSanitizer';
import { Switch } from './ui/switch';

interface ImportDialogProps {
  open: boolean;
  projects: ProjectManifest[];
  initialFile?: File | null;
  defaultProjectId?: string | null;
  onClose: () => void;
  onImport: (
    projectTarget: { projectId: string; createName?: string },
    input: ImportArtifactInput,
  ) => Promise<void>;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function basenameFromPath(rawPath: string): string {
  const cleaned = rawPath.replace(/[\\/]+$/, '');
  const parts = cleaned.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? rawPath;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ImportDialog: React.FC<ImportDialogProps> = ({
  open,
  projects,
  initialFile,
  defaultProjectId,
  onClose,
  onImport,
}) => {
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedDirPath, setSelectedDirPath] = useState<string | null>(null);
  const [projectChoice, setProjectChoice] = useState<string>('');
  const [newProjectName, setNewProjectName] = useState('');
  const [titleOverride, setTitleOverride] = useState('');
  const [kind, setKind] = useState<ArtifactKind>('design');
  const [kindManuallySet, setKindManuallySet] = useState(false);
  const [syncDesignSystem, setSyncDesignSystem] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setError(null);
    const firstProjId = projects[0]?.id;
    if (firstProjId) {
      setProjectChoice(
        defaultProjectId && projects.some((p) => p.id === defaultProjectId)
          ? defaultProjectId
          : firstProjId,
      );
    } else {
      setProjectChoice('__new__');
    }
    setSelectedDirPath(null);
    if (initialFile) {
      setSelectedFile(initialFile);
      const base = initialFile.name.replace(/\.(html?|zip)$/i, '');
      setTitleOverride(base);
      setKind(/design[\s_-]*system|tokens/i.test(base) ? 'design-system' : 'design');
      setKindManuallySet(false);
    } else {
      setSelectedFile(null);
      setTitleOverride('');
      setKind('design');
      setKindManuallySet(false);
    }
  }, [open, initialFile, defaultProjectId, projects]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) {
    return null;
  }

  const isZip = Boolean(selectedFile?.name.toLowerCase().endsWith('.zip'));
  const hasSelection = Boolean(selectedFile || selectedDirPath);
  const canPickFolder = Boolean(window.antielement?.pickWorkspaceDir);
  const showSyncSnapshotCard = kind === 'motion' || isZip || Boolean(selectedDirPath);

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    setSelectedDirPath(null);
    setSelectedFile(file);
    setError(null);
    const base = file.name.replace(/\.(html?|zip)$/i, '');
    if (!titleOverride.trim()) {
      setTitleOverride(base);
    }
    if (/design[\s_-]*system|tokens/i.test(base)) {
      setKind('design-system');
    }
    setKindManuallySet(false);
  };

  const handlePickFolder = async () => {
    if (!window.antielement?.pickWorkspaceDir || submitting) {
      fileInputRef.current?.click();
      return;
    }
    const picked = await window.antielement.pickWorkspaceDir();
    if (picked.canceled || !picked.path) {
      return;
    }
    setSelectedFile(null);
    setSelectedDirPath(picked.path);
    setError(null);
    const folderBase = basenameFromPath(picked.path);
    if (!titleOverride.trim()) {
      setTitleOverride(folderBase);
    }
    setKind('motion');
    setKindManuallySet(false);
  };

  const handleClearSelection = () => {
    setSelectedFile(null);
    setSelectedDirPath(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !hasSelection) {
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      let input: ImportArtifactInput;
      if (selectedDirPath) {
        input = {
          format: 'directory',
          sourcePath: selectedDirPath,
          title: titleOverride.trim() || undefined,
          kind: kindManuallySet ? kind : undefined,
          syncDesignSystem,
        };
      } else {
        const file = selectedFile!;
        const lowerName = file.name.toLowerCase();
        if (
          !lowerName.endsWith('.html') &&
          !lowerName.endsWith('.htm') &&
          !lowerName.endsWith('.zip')
        ) {
          setError(t('import.invalidExt'));
          setSubmitting(false);
          return;
        }
        if (lowerName.endsWith('.zip')) {
          const buf = await file.arrayBuffer();
          input = {
            format: 'zip',
            zipBase64: arrayBufferToBase64(buf),
            filename: file.name,
            title: titleOverride.trim() || undefined,
            kind: kindManuallySet ? kind : undefined,
            syncDesignSystem,
          };
        } else {
          const content = await file.text();
          input = {
            format: 'html',
            content,
            filename: file.name,
            title: titleOverride.trim() || undefined,
            kind: kind === 'motion' ? 'design' : kind,
            syncDesignSystem: false,
          };
        }
      }

      const creatingNew = projectChoice === '__new__' || projects.length === 0;
      const cleanName = newProjectName.trim() || t('import.defaultImportProjectName');
      const targetId = creatingNew
        ? cleanName
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '') || `imports-${Date.now()}`
        : projectChoice;

      await onImport(
        creatingNew ? { projectId: targetId, createName: cleanName } : { projectId: targetId },
        input,
      );
      onClose();
    } catch (err) {
      console.error('Import failed:', err);
      setError(sanitizeErrorForUser(err, 'import', locale).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('import.title')}
      onClick={() => {
        if (!submitting) {
          onClose();
        }
      }}
      className="ae-no-drag ae-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/24 p-4 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in max-h-[90vh] w-[min(92vw,488px)] overflow-y-auto rounded-[22px] bg-white p-6 text-[#15171d] shadow-[0_24px_64px_-16px_rgba(15,26,48,0.22),0_2px_8px_rgba(15,23,42,0.06)]"
      >
        {/* Header: 导入设计稿或动画工程 + × */}
        <div className="flex items-center justify-between gap-3 border-b border-[#eef0f5] pb-3.5">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#15171d]">
            {t('import.title')}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t('import.closeAria')}
            className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#f3f5f9] hover:text-[#15171d] disabled:opacity-45"
          >
            <Icon icon="heroicons:x-mark" className="h-4 w-4" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".html,.htm,.zip"
          className="hidden"
          onChange={(e) => {
            handleFileChange(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
        />

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
          {/* Selected File/Folder Card + Dashed Picker Button */}
          <div className="space-y-2.5">
            {hasSelection ? (
              <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[#e3e5fb] bg-[#f5f4fe] px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#2864eb] text-white shadow-[0_2px_6px_rgba(40,100,235,0.24)]">
                    <Icon
                      icon={
                        selectedDirPath
                          ? 'lucide:film'
                          : isZip
                            ? 'heroicons:archive-box'
                            : 'heroicons:code-bracket-square'
                      }
                      className="h-4.5 w-4.5"
                    />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="truncate text-[13.5px] font-semibold text-[#15171d]"
                      title={selectedDirPath ?? selectedFile?.name}
                    >
                      {selectedDirPath
                        ? `${basenameFromPath(selectedDirPath)}/`
                        : selectedFile?.name}
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[#767f90]">
                      {selectedDirPath
                        ? isZh
                          ? 'HyperFrames 动画工程'
                          : 'HyperFrames Motion Project'
                        : `${isZip ? 'ZIP Bundle' : 'HTML Document'}  ·  ${formatFileSize(selectedFile?.size ?? 0)}`}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleClearSelection}
                  aria-label={t('common.clear')}
                  className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-black/[0.06] hover:text-[#15171d]"
                >
                  <Icon icon="heroicons:x-mark" className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChange(e.dataTransfer.files?.[0] ?? null);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed border-[#c7d5fa] bg-[#f5f7ff] px-4 py-5 text-center transition-colors hover:border-[#2864eb] hover:bg-[#eff4ff]"
              >
                <span className="mb-2 inline-grid h-9 w-9 place-items-center rounded-[10px] bg-[#e6edfd] text-[#2864eb]">
                  <Icon icon="heroicons:arrow-up-tray" className="h-4.5 w-4.5" />
                </span>
                <span className="text-[13px] font-semibold text-[#15171d]">
                  {t('import.chooseFile')}
                </span>
                <span className="mt-0.5 text-[11.5px] text-[#767f90]">
                  {t('import.chooseFileHint')}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handlePickFolder()}
              className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#c9cef8] bg-[#fafaff] px-3 text-[12.5px] font-medium text-[#4752d9] transition-all duration-140 hover:border-[#2864eb] hover:bg-[#f3f6ff] hover:text-[#2864eb] active:scale-[0.99] disabled:opacity-45"
            >
              <Icon icon="heroicons:folder" className="h-4 w-4 shrink-0" />
              <span>
                {canPickFolder
                  ? isZh
                    ? '选择 HyperFrames / 动画工程目录…'
                    : 'Choose HyperFrames / Motion directory…'
                  : isZh
                    ? '选择文件或 HyperFrames 目录…'
                    : 'Choose file or HyperFrames directory…'}
              </span>
            </button>
          </div>

          {/* 2-Column Aligned Form Rows: 资产类型 / 名称 / 目标项目 */}
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-3">
              <span className="text-[13px] text-[#5c6577]">
                {isZh ? '资产类型' : 'Asset Type'}
              </span>
              <div className="inline-flex h-[32px] justify-self-start items-center rounded-[9px] bg-[#eff1f6] p-[3px]">
                {(
                  [
                    { id: 'design', label: t('common.design') },
                    { id: 'design-system', label: t('common.designSystem') },
                    { id: 'motion', label: t('common.kindMotion') },
                  ] as const
                ).map((item) => {
                  const active = kind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setKind(item.id);
                        setKindManuallySet(true);
                      }}
                      className={`h-[26px] cursor-pointer rounded-[7px] px-3 text-[12px] transition-all duration-140 ${
                        active
                          ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.09)]'
                          : 'font-medium text-[#6c7586] hover:text-[#151923]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-3">
              <span className="text-[13px] text-[#5c6577]">{isZh ? '名称' : 'Name'}</span>
              <input
                value={titleOverride}
                onChange={(e) => setTitleOverride(e.target.value)}
                placeholder={isZh ? '输入资产名称' : t('import.artifactTitlePlaceholder')}
                className="h-9 w-full rounded-[10px] bg-[#f3f5f9] px-3 text-[13px] text-[#15171d] transition-all placeholder:text-[#8e96a6] focus:bg-white focus:ring-[1.5px] focus:ring-[#2864eb] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-3">
              <label
                htmlFor="ae-import-project-select"
                className="pt-2 text-[13px] text-[#5c6577]"
              >
                {t('import.targetProject')}
              </label>
              <div className="space-y-2">
                <div className="relative flex h-9 w-full items-center rounded-[10px] bg-[#f3f5f9] px-3 transition-all focus-within:bg-white focus-within:ring-[1.5px] focus-within:ring-[#2864eb]">
                  <Icon
                    icon="heroicons:folder"
                    className="mr-2 h-4 w-4 shrink-0 text-[#4b5568]"
                  />
                  <select
                    id="ae-import-project-select"
                    value={projectChoice}
                    onChange={(e) => setProjectChoice(e.target.value)}
                    className="h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pr-5 text-[13px] font-medium text-[#15171d] outline-none"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                    <option value="__new__">{t('import.createNewProjectOption')}</option>
                  </select>
                  <Icon
                    icon="heroicons:chevron-down"
                    className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#7a8292]"
                  />
                </div>

                {projectChoice === '__new__' || projects.length === 0 ? (
                  <input
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder={t('import.newProjectPlaceholder')}
                    className="h-9 w-full rounded-[10px] bg-[#f3f5f9] px-3 text-[13px] text-[#15171d] transition-all placeholder:text-[#8e96a6] focus:bg-white focus:ring-[1.5px] focus:ring-[#2864eb] focus:outline-none"
                  />
                ) : null}
              </div>
            </div>
          </div>

          {/* Sync Brand & Design System Snapshot Switch Card */}
          {showSyncSnapshotCard ? (
            <div className="flex items-center justify-between gap-3 rounded-[13px] bg-[#f6f8fb] px-4 py-3">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#15171d]">
                  {isZh ? '同步品牌与设计系统快照' : t('import.syncDsTitle')}
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#7a8292]">
                  {isZh
                    ? '离线物化至 assets/brand/ 保证历史渲染可复现'
                    : t('import.syncDsDesc')}
                </div>
              </div>
              <Switch checked={syncDesignSystem} onCheckedChange={setSyncDesignSystem} />
            </div>
          ) : null}

          {error ? (
            <div className="rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          ) : null}

          {/* Footer: [取消] + [导入] */}
          <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[#eef0f5] pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-9 cursor-pointer rounded-[10px] bg-[#f3f5f9] px-4 text-[13px] font-medium text-[#2b3342] transition-all duration-140 hover:bg-[#e9edf4] active:scale-[0.98] disabled:opacity-45"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting || !hasSelection}
              className="h-9 cursor-pointer rounded-[10px] bg-[#15171c] px-4.5 text-[13px] font-medium text-white transition-all duration-140 hover:bg-[#2a2e38] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-38"
            >
              {submitting ? t('import.importing') : isZh ? '导入' : 'Import'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
