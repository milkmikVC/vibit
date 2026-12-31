import React, { useEffect, useState } from 'react';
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

export const ImportDialog: React.FC<ImportDialogProps> = ({
  open,
  projects,
  initialFile,
  defaultProjectId,
  onClose,
  onImport,
}) => {
  const { locale, t } = useI18n();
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

  const handleFileChange = (file: File | null) => {
    if (!file) {
      return;
    }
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
      onClick={() => {
        if (!submitting) {
          onClose();
        }
      }}
      className="ae-fade-in ae-no-drag fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/28 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ae-dialog-in w-full max-w-[488px] rounded-[20px] border border-[#0f172a]/[0.09] bg-white p-[22px] text-[#15171d] shadow-[0_24px_64px_-12px_rgba(15,26,48,0.20),0_3px_10px_rgba(15,23,42,0.06)]"
      >
        {/* Header (.dialoghead) */}
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#eef0f5] pb-3.5">
          <div>
            <h2 className="text-[16.5px] font-semibold tracking-[-0.015em] text-[#15171d]">
              {t('import.title')}
            </h2>
            <p className="mt-0.5 text-[12px] text-[#707784]">
              {t('import.subtitlePrefix')}
              <code className="font-mono">.html</code>
              {t('import.subtitleMiddle')}
              <code className="font-mono">.zip</code>
              {t('import.subtitleSuffix')}
            </p>
          </div>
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

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {/* File / Folder Well (.vx-file / .vx-drop) */}
          <div className="space-y-2">
            {hasSelection ? (
              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#dce6fb] bg-[#f6f9ff] px-3.5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#e8eefc] text-[#2864eb]">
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
                      className="truncate text-[13px] font-semibold text-[#15171d]"
                      title={selectedDirPath ?? selectedFile?.name}
                    >
                      {selectedDirPath
                        ? `${basenameFromPath(selectedDirPath)}/`
                        : selectedFile?.name}
                    </div>
                    <div className="text-[11.5px] text-[#6a717e]">
                      {selectedDirPath
                        ? t('common.kindMotion')
                        : isZip
                          ? 'ZIP Bundle'
                          : 'HTML Document'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleClearSelection}
                  aria-label={t('common.clear')}
                  className="inline-grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] text-[#707784] transition-colors hover:bg-[#e8eefc] hover:text-[#15171d]"
                >
                  <Icon icon="heroicons:x-mark" className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed border-[#c7d8fb] bg-[#f6f9ff] px-4 py-5 text-center transition-colors hover:border-[#2864eb] hover:bg-[#eff5ff]">
                <input
                  type="file"
                  accept=".html,.htm,.zip"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
                <span className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#e8eefc] text-[#2864eb]">
                  <Icon icon="heroicons:arrow-up-tray" className="h-4.5 w-4.5" />
                </span>
                <span className="text-[13px] font-semibold text-[#15171d]">
                  {t('import.chooseFile')}
                </span>
                <span className="mt-0.5 text-[11.5px] text-[#707784]">
                  {t('import.chooseFileHint')}
                </span>
              </label>
            )}

            {canPickFolder ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handlePickFolder()}
                className="flex h-8.5 w-full cursor-pointer items-center justify-center gap-2 rounded-[9.5px] bg-[#f3f5f9] px-3 text-[12.5px] font-medium text-[#2b3342] transition-colors hover:bg-[#e9edf4] disabled:opacity-45"
              >
                <Icon icon="lucide:folder-open" className="h-3.5 w-3.5 text-[#2864eb]" />
                <span>{t('import.chooseFolder')}</span>
              </button>
            ) : null}
          </div>

          {/* 2-Column Aligned Form Rows (.vx-rowfield) */}
          <div className="space-y-2.5 pt-0.5">
            <div className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3">
              <span className="text-[12.5px] text-[#5c6577]">{t('import.artifactType')}</span>
              <div className="inline-flex h-[30px] justify-self-start rounded-[8.5px] bg-[#f1f3f8] p-[2.5px]">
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
                      className={`h-[25px] cursor-pointer rounded-[6.5px] px-2.5 text-[12px] transition-all ${
                        active
                          ? 'bg-white font-semibold text-[#151923] shadow-[0_1px_3px_rgba(20,28,45,0.085)]'
                          : 'font-medium text-[#6c7586] hover:text-[#151923]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3">
              <span className="text-[12.5px] text-[#5c6577]">{t('import.artifactTitle')}</span>
              <input
                value={titleOverride}
                onChange={(e) => setTitleOverride(e.target.value)}
                placeholder={t('import.artifactTitlePlaceholder')}
                className="h-8.5 w-full rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] text-[#181e29] placeholder:text-[#8a909b] focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-[84px_minmax(0,1fr)] items-start gap-3">
              <label
                htmlFor="ae-import-project-select"
                className="pt-2 text-[12.5px] text-[#5c6577]"
              >
                {t('import.targetProject')}
              </label>
              <div className="space-y-2">
                <select
                  id="ae-import-project-select"
                  value={projectChoice}
                  onChange={(e) => setProjectChoice(e.target.value)}
                  className="h-8.5 w-full rounded-[9px] bg-[#f3f5f9] px-2.5 text-[12.5px] text-[#181e29] focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb] focus:outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.artifacts.length})
                    </option>
                  ))}
                  <option value="__new__">{t('import.createNewProjectOption')}</option>
                </select>

                {projectChoice === '__new__' || projects.length === 0 ? (
                  <input
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder={t('import.newProjectPlaceholder')}
                    className="h-8.5 w-full rounded-[9px] bg-[#f3f5f9] px-3 text-[12.5px] text-[#181e29] placeholder:text-[#8a909b] focus:bg-white focus:shadow-[inset_0_0_0_1.5px_#2864eb] focus:outline-none"
                  />
                ) : null}
              </div>
            </div>
          </div>

          {isZip || selectedDirPath ? (
            <div className="flex items-center justify-between gap-3 rounded-[11px] bg-[#f5f7fb] px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="text-[12.5px] font-medium text-[#15171d]">
                  {t('import.syncDsTitle')}
                </div>
                <div className="text-[11px] text-[#707784]">{t('import.syncDsDesc')}</div>
              </div>
              <Switch checked={syncDesignSystem} onCheckedChange={setSyncDesignSystem} />
            </div>
          ) : null}

          {error ? (
            <div className="rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          ) : null}

          {/* Footer (.vx-foot) */}
          <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#eef0f5] pt-3.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-8.5 cursor-pointer rounded-[9px] bg-[#f3f5f9] px-3.5 text-[12.5px] font-medium text-[#2b3342] transition-colors hover:bg-[#e9edf4] disabled:opacity-45"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting || !hasSelection}
              className="h-8.5 cursor-pointer rounded-[9px] bg-[#15171c] px-4 text-[12.5px] font-medium text-white transition-all hover:bg-[#2c303a] disabled:pointer-events-none disabled:opacity-38"
            >
              {submitting ? t('import.importing') : t('import.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
