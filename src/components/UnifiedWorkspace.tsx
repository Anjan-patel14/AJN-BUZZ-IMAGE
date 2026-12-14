'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Columns2,
  Download,
  FileImage,
  History,
  Maximize2,
  Minimize2,
  PenLine,
  ScanFace,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  compressImage,
  detectFileTransparency,
  imageDimensions,
  processImage,
  validateExportResult,
  validateImageFile,
  type ImageProcessResult,
} from '@/lib/image-engine';
import { IMAGE_TOOLS, TOOL_MAP, type ToolId } from '@/lib/image-tools';
import {
  exportLocalWorkspaceBackup,
  importLocalWorkspaceBackup,
  recentTools,
  savedPresets,
} from '@/lib/tool-state';
import { setHandoffFile } from '@/lib/workspace-handoff';

type QuickActionId =
  | 'compress-100kb'
  | 'compress-50kb'
  | 'auto-optimize'
  | 'passport-35x45'
  | 'to-webp'
  | 'strip-exif';

interface QuickActionDef {
  id: QuickActionId;
  label: string;
  targetToolId: ToolId;
  summary: string;
}

const QUICK_ACTIONS: QuickActionDef[] = [
  { id: 'compress-100kb', label: 'Shrink to 100 KB', targetToolId: 'compress-to-kb', summary: 'Portal-ready JPG under 100 KB' },
  { id: 'compress-50kb', label: 'Shrink to 50 KB', targetToolId: 'compress-to-kb', summary: 'Strict form limit under 50 KB' },
  { id: 'auto-optimize', label: 'Auto Compress', targetToolId: 'compress', summary: 'Balanced web quality & size' },
  { id: 'passport-35x45', label: 'Passport 35×45 mm', targetToolId: 'passport-photo-maker', summary: '413 × 531 px at 300 DPI' },
  { id: 'to-webp', label: 'Convert WebP', targetToolId: 'convert', summary: 'Modern lightweight web format' },
  { id: 'strip-exif', label: 'Remove EXIF / GPS', targetToolId: 'remove-metadata', summary: 'Clean pixel re-encode' },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function extractDroppedFile(dataTransfer: DataTransfer | null): File | null {
  if (!dataTransfer) return null;
  if (dataTransfer.files && dataTransfer.files.length > 0) {
    return dataTransfer.files[0] || null;
  }
  if (dataTransfer.items && dataTransfer.items.length > 0) {
    for (let i = 0; i < dataTransfer.items.length; i += 1) {
      const item = dataTransfer.items[i];
      if (item && item.kind === 'file') {
        const f = item.getAsFile();
        if (f) return f;
      }
    }
  }
  return null;
}

function countDraggedFiles(dataTransfer: DataTransfer | null): number {
  if (!dataTransfer) return 1;
  if (dataTransfer.items && dataTransfer.items.length > 0) {
    let count = 0;
    for (let i = 0; i < dataTransfer.items.length; i += 1) {
      if (dataTransfer.items[i]?.kind === 'file') count += 1;
    }
    if (count > 0) return count;
  }
  if (dataTransfer.files && dataTransfer.files.length > 0) {
    return dataTransfer.files.length;
  }
  return 1;
}

export function UnifiedWorkspace() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const windowDragDepthRef = useRef(0);
  const runSeqRef = useRef(0);
  const dropPulseTimerRef = useRef<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [meta, setMeta] = useState<{ width: number; height: number; size: number; type: string; hasTransparency?: boolean } | null>(null);
  const [activeAction, setActiveAction] = useState<QuickActionId>('auto-optimize');
  const [result, setResult] = useState<ImageProcessResult | null>(null);
  const [resultUrl, setResultUrl] = useState('');
  const [working, setWorking] = useState(false);
  const [splitPos, setSplitPos] = useState(50);
  const [showSplit, setShowSplit] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isWindowDragging, setIsWindowDragging] = useState(false);
  const [draggedCount, setDraggedCount] = useState(0);
  const [dropAccepted, setDropAccepted] = useState(false);
  const [error, setError] = useState('');
  const [backupNotice, setBackupNotice] = useState('');
  const [recent, setRecent] = useState<ToolId[]>([]);
  const [presetCount, setPresetCount] = useState(0);

  useEffect(() => {
    const sync = () => {
      setRecent(recentTools().slice(0, 5));
      setPresetCount(savedPresets().length);
    };
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('ajn-buzz-local-state', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('ajn-buzz-local-state', sync);
    };
  }, []);

  useEffect(() => {
    const resetDragState = () => {
      windowDragDepthRef.current = 0;
      dragDepthRef.current = 0;
      setIsWindowDragging(false);
      setIsDragging(false);
      setDraggedCount(0);
    };

    const handleWindowDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      windowDragDepthRef.current += 1;
      setIsWindowDragging(true);
      setDraggedCount(countDraggedFiles(e.dataTransfer));
    };

    const handleWindowDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
    };

    const handleWindowDragLeave = () => {
      windowDragDepthRef.current = Math.max(0, windowDragDepthRef.current - 1);
      if (windowDragDepthRef.current === 0) {
        resetDragState();
      }
    };

    const handleWindowDrop = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
      }
      resetDragState();
    };

    window.addEventListener('dragenter', handleWindowDragEnter);
    window.addEventListener('dragover', handleWindowDragOver);
    window.addEventListener('dragleave', handleWindowDragLeave);
    window.addEventListener('drop', handleWindowDrop);
    window.addEventListener('dragend', resetDragState);
    window.addEventListener('blur', resetDragState);

    return () => {
      window.removeEventListener('dragenter', handleWindowDragEnter);
      window.removeEventListener('dragover', handleWindowDragOver);
      window.removeEventListener('dragleave', handleWindowDragLeave);
      window.removeEventListener('drop', handleWindowDrop);
      window.removeEventListener('dragend', resetDragState);
      window.removeEventListener('blur', resetDragState);
      if (dropPulseTimerRef.current) window.clearTimeout(dropPulseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  const recommendations = useMemo(() => {
    if (!meta) return [];
    const recs: Array<{ toolId: ToolId; label: string; reason: string }> = [];
    const ratio = meta.width / Math.max(1, meta.height);
    if (meta.size > 150 * 1024) {
      recs.push({
        toolId: 'compress-to-kb',
        label: 'Compress to 100 KB',
        reason: `File is ${formatBytes(meta.size)} — shrink for portals`,
      });
    }
    if (ratio >= 0.62 && ratio <= 0.92) {
      recs.push({
        toolId: 'passport-photo-maker',
        label: 'Passport Photo Maker',
        reason: 'Portrait framing detected — ideal for 35×45 mm IDs',
      });
    }
    if (ratio >= 1.8 && meta.height <= 900) {
      recs.push({
        toolId: 'signature-background-remover',
        label: 'Clean Signature BG',
        reason: 'Wide strip detected — remove paper background cleanly',
      });
    }
    if (meta.type === 'PNG' && meta.size > 200 * 1024) {
      recs.push({
        toolId: 'convert',
        label: 'Convert to WebP / JPG',
        reason: 'Large lossless PNG — save 60–80% as WebP',
      });
    }
    if (meta.width > 2000 || meta.height > 2000) {
      recs.push({
        toolId: 'resize',
        label: 'Resize Dimensions',
        reason: `High-res ${meta.width}×${meta.height} px`,
      });
    }
    if (recs.length < 3) {
      recs.push({
        toolId: 'remove-metadata',
        label: 'Strip EXIF / GPS',
        reason: 'Ensure personal location & camera tags are removed',
      });
    }
    return recs.slice(0, 3);
  }, [meta]);

  const runQuickAction = useCallback(async (activeFile: File, action: QuickActionId) => {
    const seq = ++runSeqRef.current;
    setWorking(true);
    setError('');
    try {
      let processed: ImageProcessResult;
      if (action === 'compress-100kb') {
        processed = await compressImage(activeFile, {
          mode: 'target',
          targetBytes: 100 * 1024,
          format: 'image/jpeg',
        });
      } else if (action === 'compress-50kb') {
        processed = await compressImage(activeFile, {
          mode: 'target',
          targetBytes: 50 * 1024,
          format: 'image/jpeg',
        });
      } else if (action === 'auto-optimize') {
        processed = await compressImage(activeFile, {
          mode: 'auto',
          format: activeFile.type === 'image/png' ? 'image/webp' : 'image/jpeg',
        });
      } else if (action === 'passport-35x45') {
        const passportTool = TOOL_MAP.get('passport-photo-maker')!;
        processed = await processImage(activeFile, passportTool, {
          physicalWidth: 35,
          physicalHeight: 45,
          unit: 'mm',
          dpi: 300,
          format: 'image/jpeg',
          quality: 0.92,
          backgroundColor: '#ffffff',
        });
      } else if (action === 'to-webp') {
        const convertTool = TOOL_MAP.get('convert')!;
        processed = await processImage(activeFile, convertTool, {
          format: 'image/webp',
          quality: 0.86,
        });
      } else {
        const metaTool = TOOL_MAP.get('remove-metadata')!;
        processed = await processImage(activeFile, metaTool, {
          format: activeFile.type === 'image/png' ? 'image/png' : 'image/jpeg',
          quality: 0.92,
        });
      }

      if (seq !== runSeqRef.current) return;

      const exportCheck = validateExportResult(processed);
      if (!exportCheck.ok) {
        setError(exportCheck.error);
        return;
      }

      const nextUrl = URL.createObjectURL(processed.blob);
      setResult(processed);
      setResultUrl(prev => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch (err) {
      if (seq !== runSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to process this image in the browser.');
    } finally {
      if (seq === runSeqRef.current) {
        setWorking(false);
      }
    }
  }, []);

  const handleSelectFile = useCallback(async (selected: File | null, fromDrop = false) => {
    if (!selected) return;
    setError('');
    const check = validateImageFile(selected, 30);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    if (fromDrop) {
      setDropAccepted(true);
      if (dropPulseTimerRef.current) window.clearTimeout(dropPulseTimerRef.current);
      dropPulseTimerRef.current = window.setTimeout(() => setDropAccepted(false), 320);
    }
    try {
      const dims = await imageDimensions(selected);
      const hasTransparency = await detectFileTransparency(selected).catch(() => false);
      const nextUrl = URL.createObjectURL(selected);
      setSourceUrl(prev => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setFile(selected);
      setMeta({
        width: dims.width,
        height: dims.height,
        size: selected.size,
        type: (selected.type || 'image/jpeg').replace('image/', '').toUpperCase(),
        hasTransparency,
      });
      const ratio = dims.width / Math.max(1, dims.height);
      const smartDefault: QuickActionId =
        selected.size > 150 * 1024
          ? 'compress-100kb'
          : ratio >= 0.62 && ratio <= 0.92
          ? 'passport-35x45'
          : 'auto-optimize';
      setActiveAction(smartDefault);
      void runQuickAction(selected, smartDefault);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not decode this image. Please try another JPG, PNG, or WebP file.'
      );
    }
  }, [runQuickAction]);

  // Allow users to paste screenshots or copied images directly with Ctrl+V / Cmd+V
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item && item.kind === 'file' && item.type.startsWith('image/')) {
          const pasted = item.getAsFile();
          if (pasted) {
            e.preventDefault();
            const ext = pasted.type === 'image/jpeg' ? 'jpg' : pasted.type === 'image/webp' ? 'webp' : 'png';
            const named =
              pasted.name && pasted.name !== 'image.png'
                ? pasted
                : new File([pasted], `pasted-image.${ext}`, { type: pasted.type });
            void handleSelectFile(named, true);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleSelectFile]);

  function handleZoneDragEnter(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (e.dataTransfer?.types?.includes('Files')) {
      setIsDragging(true);
      setDraggedCount(countDraggedFiles(e.dataTransfer));
    }
  }

  function handleZoneDragOver(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    if (!isDragging) setIsDragging(true);
  }

  function handleZoneDragLeave(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleZoneDrop(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    windowDragDepthRef.current = 0;
    setIsDragging(false);
    setIsWindowDragging(false);
    setDraggedCount(0);
    const dropped = extractDroppedFile(e.dataTransfer);
    void handleSelectFile(dropped, true);
  }

  async function openInDedicatedTool(toolId: ToolId) {
    if (file) {
      await setHandoffFile(file);
    }
    router.push(`/${toolId}`);
  }

  function handleClear() {
    runSeqRef.current += 1;
    setWorking(false);
    setFile(null);
    setMeta(null);
    setResult(null);
    setError('');
    setSourceUrl(prev => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setResultUrl(prev => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    if (inputRef.current) inputRef.current.value = '';
  }

  function handleExportBackup() {
    const data = exportLocalWorkspaceBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `ajn-buzz-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`);
    setBackupNotice('Saved local presets & favorites backup file.');
    window.setTimeout(() => setBackupNotice(''), 3500);
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const text = await f.text();
    const res = importLocalWorkspaceBackup(text);
    setBackupNotice(
      res.ok
        ? `Restored ${res.presetsCount} presets and ${res.favoritesCount} favorites.`
        : 'Invalid backup JSON file.'
    );
    window.setTimeout(() => setBackupNotice(''), 4000);
  }

  const savingsPct =
    result && meta && meta.size > 0 ? Math.round((1 - result.blob.size / meta.size) * 100) : null;
  const activeDef = QUICK_ACTIONS.find(a => a.id === activeAction) || QUICK_ACTIONS[0]!;

  return (
    <div className="unified-studio-shell animate-rise">
      {!file ? (
        <div className="unified-hero-grid">
          <div className="unified-hero-left">
            <h1 className="studio-headline">
              Drop an image once. Compress, size, or print in seconds.
            </h1>
            <p className="studio-subhead">
              Every file is decoded and processed directly in your browser using Canvas and Web Workers — instant KB targets, 300 DPI passport sheets, and crisp signatures without creating an account.
            </p>

            {/* Prominent Unified Dropzone with Boundary Micro-Interactions */}
            <div
              className={`unified-dropzone ${isDragging ? 'drag-active' : ''} ${
                isWindowDragging && !isDragging ? 'window-dragging' : ''
              } ${dropAccepted ? 'drop-accepted' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Drop an image here or click to start processing immediately"
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragEnter={handleZoneDragEnter}
              onDragOver={handleZoneDragOver}
              onDragLeave={handleZoneDragLeave}
              onDrop={handleZoneDrop}
            >
              <div className="dropzone-corners" aria-hidden="true">
                <span className="corner-tl" />
                <span className="corner-tr" />
                <span className="corner-bl" />
                <span className="corner-br" />
              </div>
              <div className="unified-dropzone-icon">
                <UploadCloud size={26} />
              </div>
              <div className="unified-dropzone-copy">
                <strong>
                  {isDragging
                    ? draggedCount > 1
                      ? `Release to open first of ${draggedCount} files`
                      : 'Release to open in studio'
                    : isWindowDragging
                    ? 'Drop image into this zone'
                    : 'Drop, choose, or paste (Ctrl+V) an image'}
                </strong>
                <span>
                  {isDragging
                    ? 'Local browser processing starts immediately · Zero server upload'
                    : 'JPG, PNG, WebP, GIF, or SVG up to 30 MB · Instant smart recommendations & live before/after'}
                </span>
              </div>
              <span className="btn primary compact unified-drop-cta">
                {isDragging ? 'Drop now' : 'Choose image'}
              </span>
              <input
                ref={inputRef}
                type="file"
                accept="image/*,.svg"
                hidden
                aria-label="Choose image for unified workspace"
                onChange={e => {
                  const chosen = e.currentTarget.files?.[0] || null;
                  e.currentTarget.value = '';
                  void handleSelectFile(chosen);
                }}
              />
            </div>

            {error ? (
              <div className="error" role="alert" style={{ marginTop: 6 }}>
                {error}
              </div>
            ) : null}

            {/* Clean Intent Shortcuts */}
            <div className="intent-shortcut-row" aria-label="Common starting tasks">
              <span className="intent-label">Or jump straight to:</span>
              <Link href="/compress-to-kb" className="intent-link">
                <Minimize2 size={14} /> Shrink to 20–100 KB
              </Link>
              <Link href="/passport-photo-maker" className="intent-link">
                <ScanFace size={14} /> Passport 35×45 mm
              </Link>
              <Link href="/signature-maker" className="intent-link">
                <PenLine size={14} /> Signature Maker
              </Link>
              <Link href="/resize" className="intent-link">
                <Maximize2 size={14} /> Resize Pixels
              </Link>
            </div>
          </div>

          {/* Editorial Studio Visual Anchor */}
          <div className="unified-hero-media">
            <div className="studio-media-frame">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/studio/hero-studio.jpg"
                alt="Minimalist digital photography desk displaying portrait alignment guides and printed passport photo sheets"
                referrerPolicy="no-referrer"
                className="studio-hero-img"
              />
              <div className="studio-media-scrim">
                <div className="studio-media-caption">
                  <span className="studio-caption-kicker">Precision on-device workflow</span>
                  <strong>Exact pixels, millimeters, DPI headers, and KB limits — verified live.</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ACTIVE UNIFIED WORKSPACE AFTER UPLOAD */
        <div
          className={`unified-active-card animate-rise ${isDragging ? 'drag-active' : ''} ${
            dropAccepted ? 'drop-accepted' : ''
          }`}
          onDragEnter={handleZoneDragEnter}
          onDragOver={handleZoneDragOver}
          onDragLeave={handleZoneDragLeave}
          onDrop={handleZoneDrop}
        >
          {isDragging ? (
            <div className="unified-active-drop-overlay" aria-live="polite">
              <div className="dropzone-corners" aria-hidden="true">
                <span className="corner-tl" />
                <span className="corner-tr" />
                <span className="corner-bl" />
                <span className="corner-br" />
              </div>
              <div className="unified-dropzone-icon">
                <UploadCloud size={28} />
              </div>
              <strong>Release to replace current image</strong>
              <span>Instant local processing · Existing file will be replaced</span>
            </div>
          ) : null}

          <div className="unified-active-head">
            <div className="unified-file-summary">
              <FileImage size={18} />
              <div>
                <strong>{file.name}</strong>
                <span className="tabular-nums">
                  {meta ? `${meta.width} × ${meta.height} px · ${formatBytes(meta.size)} · ${meta.type}` : ''}
                </span>
              </div>
            </div>
            <div className="unified-head-actions">
              <button
                type="button"
                className="btn compact"
                onClick={() => inputRef.current?.click()}
              >
                Replace image
              </button>
              <button
                type="button"
                className="icon-button compact danger"
                onClick={handleClear}
                aria-label="Remove loaded image"
                title="Remove loaded image"
              >
                <Trash2 size={16} />
              </button>
              <input
                ref={inputRef}
                type="file"
                accept="image/*,.svg"
                hidden
                onChange={e => {
                  const chosen = e.currentTarget.files?.[0] || null;
                  e.currentTarget.value = '';
                  void handleSelectFile(chosen);
                }}
              />
            </div>
          </div>

          {error ? (
            <div className="error" role="alert">
              {error}
            </div>
          ) : null}

          <div className="unified-active-grid">
            {/* Left: Interactive Before / After Comparison Preview */}
            <div className="unified-stage-pane">
              <div className="unified-stage-toolbar">
                <span className="small muted">
                  {working ? 'Processing live in browser…' : activeDef.summary}
                </span>
                <button
                  type="button"
                  className={`btn compact ${showSplit ? 'primary' : ''}`}
                  onClick={() => setShowSplit(s => !s)}
                >
                  <Columns2 size={14} /> {showSplit ? 'Split Compare On' : 'Compare Before / After'}
                </button>
              </div>

              <div className="unified-compare-frame">
                {showSplit && resultUrl ? (
                  <div className="before-after-container">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resultUrl} alt="Processed result preview" className="ba-after-img" />
                    <div className="ba-before-clip" style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={sourceUrl} alt="Original image preview" className="ba-before-img" />
                    </div>
                    <div className="ba-divider" style={{ left: `${splitPos}%` }} aria-hidden="true" />
                    <div className="preview-badge">Original ({splitPos}%) / Result</div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPos}
                      aria-label="Slide to compare original and processed image"
                      className="ba-slider"
                      onChange={e => setSplitPos(Number(e.target.value))}
                    />
                  </div>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={resultUrl || sourceUrl}
                    alt="Live processed preview"
                    className="unified-single-img"
                  />
                )}
              </div>

              {result && meta ? (
                <div className="unified-metrics-bar tabular-nums">
                  <div>
                    <span>Original</span>
                    <strong>{formatBytes(meta.size)}</strong>
                  </div>
                  <div>
                    <span>New size</span>
                    <strong className="positive">{formatBytes(result.blob.size)}</strong>
                  </div>
                  <div>
                    <span>Dimensions</span>
                    <strong>{result.width} × {result.height} px</strong>
                  </div>
                  <div>
                    <span>Change</span>
                    <strong className={savingsPct !== null && savingsPct >= 0 ? 'positive' : ''}>
                      {savingsPct !== null
                        ? savingsPct >= 0
                          ? `${savingsPct}% smaller`
                          : `${Math.abs(savingsPct)}% larger`
                        : 'Ready'}
                    </strong>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Right: Instant Action Switcher + Smart Recommendations + Full Tool Handoff */}
            <div className="unified-controls-pane">
              <div>
                <div className="eyebrow">1. Instant browser action</div>
                <div className="unified-action-grid" role="tablist" aria-label="Quick image actions">
                  {QUICK_ACTIONS.map(act => (
                    <button
                      key={act.id}
                      type="button"
                      role="tab"
                      aria-selected={activeAction === act.id}
                      className={`unified-action-btn ${activeAction === act.id ? 'active' : ''}`}
                      onClick={() => {
                        setActiveAction(act.id);
                        void runQuickAction(file, act.id);
                      }}
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>

              {result ? (
                <div className="unified-download-box">
                  <div className="unified-download-note">
                    {result.note || `Output ready: ${result.width} × ${result.height} px (${formatBytes(result.blob.size)}).`}
                    {meta?.hasTransparency && result.type === 'image/jpeg' ? (
                      <span style={{ display: 'block', marginTop: 4, color: '#92400e', fontSize: 11.5 }}>
                        Transparent areas were flattened onto a crisp white background for JPG compatibility.
                      </span>
                    ) : null}
                  </div>
                  <div className="unified-download-actions">
                    <button
                      type="button"
                      className="btn success"
                      disabled={working}
                      onClick={() => {
                        const ext = result.type === 'image/jpeg' ? 'jpg' : result.type === 'image/webp' ? 'webp' : 'png';
                        const base = file.name.replace(/\.[^.]+$/, '');
                        downloadBlob(result.blob, `${base}-${activeAction}.${ext}`);
                      }}
                    >
                      <Download size={16} /> Download Result
                    </button>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => void openInDedicatedTool(activeDef.targetToolId)}
                    >
                      <SlidersHorizontal size={15} /> Fine-tune in full tool <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              ) : null}

              {recommendations.length > 0 ? (
                <div className="unified-recs">
                  <div className="eyebrow">Recommended for this image</div>
                  <div className="unified-rec-list">
                    {recommendations.map(rec => (
                      <button
                        key={rec.toolId}
                        type="button"
                        className="unified-rec-item"
                        onClick={() => void openInDedicatedTool(rec.toolId)}
                      >
                        <div>
                          <strong>{rec.label}</strong>
                          <span>{rec.reason}</span>
                        </div>
                        <ArrowRight size={15} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* User History & Local Backup Continuity Bar */}
      {(recent.length > 0 || presetCount > 0) ? (
        <div className="history-continuity-bar">
          <div className="history-continuity-left">
            <History size={15} />
            <span className="history-label">Continue locally:</span>
            <div className="history-links">
              {recent.map(id => {
                const t = IMAGE_TOOLS.find(item => item.id === id);
                if (!t) return null;
                return (
                  <Link key={id} href={`/${id}`} className="history-link-item">
                    {t.shortName}
                  </Link>
                );
              })}
              {presetCount > 0 ? (
                <Link href="/presets" className="history-link-item accent">
                  Saved Presets ({presetCount})
                </Link>
              ) : null}
            </div>
          </div>
          <div className="history-continuity-right">
            <button type="button" className="history-backup-btn" onClick={handleExportBackup}>
              Export backup
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="history-backup-btn"
              onClick={() => backupInputRef.current?.click()}
            >
              Restore
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={e => void handleImportBackup(e)}
            />
          </div>
        </div>
      ) : null}

      {backupNotice ? (
        <div className="notice" role="status" style={{ marginTop: 8 }}>
          {backupNotice}
        </div>
      ) : null}
    </div>
  );
}
