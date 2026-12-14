'use client';

import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Columns2,
  Download,
  Eye,
  FileArchive,
  Grid,
  Lightbulb,
  Maximize2,
  PenTool,
  Play,
  RefreshCcw,
  RotateCcw,
  ScanFace,
  Scissors,
  Share2,
  Sliders,
  Sparkles,
  Trash2,
  UploadCloud,
  WifiOff,
  X,
} from 'lucide-react';
import {
  applyBrushStrokesToCanvas,
  compressImage,
  detectFileTransparency,
  detectSignatureInkBounds,
  imageDimensions,
  measureEdgeVariance,
  physicalFromPixels,
  pixelsFromPhysical,
  processImage,
  releaseCanvas,
  removeEdgeConnectedPaperBackground,
  validateExportResult,
  type CompressionMode,
  type ImageOptions,
  type ImageProcessResult,
  type OutputFormat,
} from '@/lib/image-engine';
import { TOOL_MAP, type ImageTool, type PhysicalUnit, type ToolId } from '@/lib/image-tools';
import { markRecentTool, savedPresets, savePreset } from '@/lib/tool-state';
import { consumeHandoffFile, setHandoffFile } from '@/lib/workspace-handoff';
import { CanvasStage } from './CanvasStage';
import { FeedbackModal } from './FeedbackModal';
import { SignaturePad } from './SignaturePad';
import {
  computeA4GridLayout,
  DEFAULT_TRANSFORM,
  drawTransformedImage,
  type BrushStroke,
  type CropBox,
  type StageTransform,
} from '@/lib/stage-math';

function outputExt(type: string) {
  return type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png';
}

function safeName(name: string) {
  const base = name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || 'image';
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function sourceFormat(file: File): OutputFormat | null {
  return file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp'
    ? file.type
    : null;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function getProTip(tool: ImageTool): { title: string; tip: string } {
  switch (tool.workflow) {
    case 'compress':
    case 'compress-target':
      return {
        title: 'Pro Tip · Target KB & Format Selection',
        tip: 'Switch Output format to JPG or WebP when aiming for strict portal limits (such as 20 KB or 50 KB). PNG is lossless and cannot shrink as aggressively as JPG or WebP.',
      };
    case 'signature-compress':
      return {
        title: 'Pro Tip · Crisp Small Signatures',
        tip: 'For 10 KB–20 KB government portal signature limits, crop blank margins first or choose JPG/WebP output so strokes stay sharp at smaller byte sizes.',
      };
    case 'resize-px':
      return {
        title: 'Pro Tip · Prevent Stretching',
        tip: 'Keep "Lock aspect ratio" enabled while typing either width or height so your image scales proportionally without distortion.',
      };
    case 'resize-physical':
    case 'photo-size':
    case 'signature-resize':
      return {
        title: 'Pro Tip · Physical Size Formula',
        tip: 'Pixels are calculated using (Millimetres ÷ 25.4) × DPI. Use 300 DPI for crisp print quality or 96–150 DPI for lightweight online portal uploads.',
      };
    case 'photo-preset':
      return {
        title: 'Pro Tip · Passport & ID Framing',
        tip: 'Drag, pinch, or scroll directly on the photo stage to position your head inside the visual aid oval, enable A4 Print Sheet for multi-copy printing, and always verify your portal’s official photo specs.',
      };
    case 'crop':
    case 'aspect-crop':
      return {
        title: 'Pro Tip · Composition & Framing',
        tip: 'Use 1:1 for profile avatars, 3:4 for portrait ID cards, or 16:9 for widescreen banners, then drag or zoom directly on the stage.',
      };
    case 'dpi':
      return {
        title: 'Pro Tip · Density Metadata vs Pixels',
        tip: 'Changing DPI updates the embedded print density header (JFIF/pHYs) to 300 DPI without altering visual pixel dimensions.',
      };
    case 'signature-maker':
    case 'signature-trim':
    case 'signature-remove-bg':
    case 'signature-png':
      return {
        title: 'Pro Tip · High-Contrast Signatures',
        tip: 'Sign on plain white paper under even lighting (avoid shadows) so automatic background removal, edge softness, and margin trimming produce clean edges.',
      };
    case 'photo-editor':
      return {
        title: 'Pro Tip · Balanced Adjustments',
        tip: 'Subtle 5%–15% boosts in brightness and contrast brighten indoor portraits naturally without clipping highlights.',
      };
    case 'text-overlay':
      return {
        title: 'Pro Tip · Readable Watermarks',
        tip: 'Lower opacity to 40%–65% and place text in a corner for non-intrusive watermarks, or center at 90% opacity for bold titles.',
      };
    case 'dimension-check':
    case 'quality-check':
      return {
        title: 'Pro Tip · Instant Local Telemetry',
        tip: 'Drop any image to inspect exact pixel width, height, aspect ratio, megapixels, and byte size immediately—files never leave your browser.',
      };
    case 'upscale':
      return {
        title: 'Pro Tip · Smooth High-Resolution Scaling',
        tip: '2× upscaling doubles width and height using high-quality bicubic browser resampling, safely capped at 16.7 MP for cross-device browser stability.',
      };
    case 'rotate':
      return {
        title: 'Pro Tip · Orientation Fix',
        tip: 'Use 90° or 270° rotation to fix sideways mobile scans, or combine 0° rotation with horizontal flip to mirror selfies.',
      };
    case 'remove-metadata':
      return {
        title: 'Pro Tip · Complete EXIF & GPS Stripping',
        tip: 'Re-encoding from decoded canvas pixels guarantees camera serial numbers, timestamps, and GPS coordinates are excluded from the new file.',
      };
    default:
      return {
        title: 'Pro Tip · Format Choice',
        tip: 'Choose JPG for photographs and form uploads, PNG for transparent graphics or signatures, and WebP for maximum web compression.',
      };
  }
}

type CompressOutput = 'keep' | OutputFormat;
type TargetUnit = 'KB' | 'MB';
type ProcessedItem = ImageProcessResult & { name: string; url: string; originalSize: number };
type PreviewTelemetry = { width: number; height: number; size: number; type: OutputFormat };
type SourceTelemetry = {
  width: number;
  height: number;
  size: number;
  type: string;
  aspectRatio: string;
  aspectDecimal: string;
  megapixels: string;
  orientation: 'Landscape' | 'Portrait' | 'Square';
  bitsPerPixel: string;
};

function baseOptions(tool: ImageTool): ImageOptions {
  return {
    quality: tool.workflow === 'quality-check' ? 0.82 : 0.9,
    format:
      tool.workflow === 'photo-preset' ||
      tool.workflow === 'dpi' ||
      tool.workflow === 'to-jpg' ||
      tool.workflow === 'quality-check'
        ? 'image/jpeg'
        : tool.category === 'Signature' || tool.workflow === 'jpg-to-png'
        ? 'image/png'
        : 'image/webp',
    angle: tool.workflow === 'rotate' ? 90 : 0,
    flip: 'none',
    amount: tool.workflow === 'upscale' ? 2 : 42,
    softness: 28,
    recolorInk: false,
    inkColor: '#0f172a',
    transparentBackground: true,
    autoTrim:
      tool.workflow === 'signature-maker' ||
      tool.workflow === 'signature-remove-bg' ||
      tool.workflow === 'signature-png',
    useCustomSize: false,
    brushStrokes: [],
    text: tool.workflow === 'text-overlay' ? 'Sample Text' : undefined,
    opacity: 0.85,
    fontSize: 48,
    color: '#ffffff',
    backgroundColor: '#ffffff',
    brightness: 100,
    contrast: 100,
    saturation: 100,
    blur: 0,
    position: 'center',
    width: tool.workflow === 'signature-maker' ? 600 : 1200,
    height: tool.workflow === 'signature-maker' ? 200 : 630,
    unit: tool.defaultUnit || tool.preset?.unit || (tool.workflow === 'signature-maker' ? 'px' : 'cm'),
    physicalWidth:
      tool.preset?.width ||
      (tool.defaultUnit === 'mm'
        ? 35
        : tool.defaultUnit === 'in'
        ? 2
        : tool.category === 'Signature'
        ? 5
        : 3.5),
    physicalHeight:
      tool.preset?.height ||
      (tool.defaultUnit === 'mm'
        ? 45
        : tool.defaultUnit === 'in'
        ? 2
        : tool.category === 'Signature'
        ? 2
        : 4.5),
    dpi: tool.preset?.dpi || 300,
    ratioWidth: 1,
    ratioHeight: 1,
    anchorX: 0.5,
    anchorY: tool.workflow === 'photo-preset' ? 0.42 : 0.5,
    zoom: 1,
    replaceBackground: false,
    trimMargin: 12,
    a4Sheet: false,
    a4Count: 8,
    a4MarginMm: 10,
    a4SpacingMm: 4,
    targetKb: 0,
  };
}

const PHOTO_BG_PRESETS = [
  { label: 'White', hex: '#ffffff' },
  { label: 'Light Blue', hex: '#dbeafe' },
  { label: 'Soft Grey', hex: '#f1f5f9' },
  { label: 'Sky Blue', hex: '#bae6fd' },
  { label: 'Cream', hex: '#fef9c3' },
];

const SIGNATURE_INK_PRESETS = [
  { label: 'Black', hex: '#0f172a' },
  { label: 'Royal Blue', hex: '#1d4ed8' },
  { label: 'Navy', hex: '#1e3a8a' },
  { label: 'Crimson', hex: '#dc2626' },
];

export function ImageEditor({ tool }: { tool: ImageTool }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [sourceUrl, setSourceUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewMeta, setPreviewMeta] = useState<PreviewTelemetry | null>(null);
  const [showOriginalPreview, setShowOriginalPreview] = useState(false);
  const [splitCompare, setSplitCompare] = useState(false);
  const [comparePosition, setComparePosition] = useState(50);
  const [showFaceGuide, setShowFaceGuide] = useState(tool.workflow === 'photo-preset');
  const [isOffline, setIsOffline] = useState(false);
  const [sourceMeta, setSourceMeta] = useState<SourceTelemetry | null>(null);
  const [sourceHasTransparency, setSourceHasTransparency] = useState(false);
  const [results, setResults] = useState<ProcessedItem[]>([]);
  const [batchBlob, setBatchBlob] = useState<Blob | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const [previewWorking, setPreviewWorking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [livePreview, setLivePreview] = useState(true);
  const [liveResult, setLiveResult] = useState<ProcessedItem | null>(null);
  const [lockAspect, setLockAspect] = useState(
    !['resize-physical', 'photo-size'].includes(tool.workflow)
  );
  const [ratio, setRatio] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [isWindowDragging, setIsWindowDragging] = useState(false);
  const [draggedFileCount, setDraggedFileCount] = useState(0);
  const [dropAccepted, setDropAccepted] = useState(false);
  const [options, setOptions] = useState<ImageOptions>(() => baseOptions(tool));
  const [compressMode, setCompressMode] = useState<CompressionMode>(
    tool.workflow === 'compress' ? 'auto' : 'target'
  );
  const [targetValue, setTargetValue] = useState(tool.workflow === 'signature-compress' ? 20 : 100);
  const [targetUnit, setTargetUnit] = useState<TargetUnit>('KB');
  const [compressOutput, setCompressOutput] = useState<CompressOutput>(
    tool.workflow === 'signature-compress' ? 'image/jpeg' : 'keep'
  );

  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [padCanvasSource, setPadCanvasSource] = useState<HTMLCanvasElement | null>(null);
  const [padClearTrigger, setPadClearTrigger] = useState(0);
  const [isPadActive, setIsPadActive] = useState(false);
  const [processedSigCanvas, setProcessedSigCanvas] = useState<HTMLCanvasElement | null>(null);
  const [processedPhotoCanvas, setProcessedPhotoCanvas] = useState<HTMLCanvasElement | null>(null);
  const [edgeVarianceInfo, setEdgeVarianceInfo] = useState<{ variance: number; highVariance: boolean } | null>(null);

  const [stageTransform, setStageTransform] = useState<StageTransform>(() => ({
    ...DEFAULT_TRANSFORM,
    rotation: tool.workflow === 'rotate' ? 90 : 0,
  }));
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [mobileControlTab, setMobileControlTab] = useState<'options' | 'info'>('options');
  const [passportStep, setPassportStep] = useState<'size' | 'look' | 'print'>('size');
  const [passportCustomSize, setPassportCustomSize] = useState(false);
  const [showA4Modal, setShowA4Modal] = useState(false);
  const [sigInputMode, setSigInputMode] = useState<'draw' | 'upload'>('draw');
  const [confirmClearSig, setConfirmClearSig] = useState(false);
  const [sigBackdrop, setSigBackdrop] = useState<'checker' | 'white' | 'dark'>('checker');
  const [showCompressAdvanced, setShowCompressAdvanced] = useState(tool.workflow === 'signature-compress');

  const isInteractiveStageTool = [
    'photo-preset',
    'crop',
    'aspect-crop',
    'rotate',
    'photo-editor',
    'text-overlay',
    'signature-maker',
    'signature-trim',
    'signature-resize',
    'signature-remove-bg',
    'signature-png',
    'resize-physical',
    'photo-size',
  ].includes(tool.workflow);

  const inputRef = useRef<HTMLInputElement>(null);
  const a4PreviewCanvasRef = useRef<HTMLCanvasElement>(null);
  const a4ModalCanvasRef = useRef<HTMLCanvasElement>(null);
  const handoffCheckedRef = useRef(false);
  const dragDepth = useRef(0);
  const windowDragDepth = useRef(0);
  const dropPulseTimerRef = useRef<number | null>(null);
  const previewRun = useRef(0);
  const runSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const objectUrls = useRef<Set<string>>(new Set());
  const padBlobTimerRef = useRef<number | null>(null);

  const maxMb = Number(process.env.NEXT_PUBLIC_IMAGE_MAX_INPUT_MB || 30);
  const configuredBatch = Number(process.env.NEXT_PUBLIC_IMAGE_BATCH_LIMIT || 20);
  const singleRun = [
    'compress',
    'compress-to-kb',
    'signature-size-reducer',
    'signature-maker',
    'passport-photo-maker',
    'id-photo-maker',
    'photo-35x45',
    'photo-2x2',
  ].includes(tool.id);
  const runLimit = singleRun ? 1 : configuredBatch;

  const forcedType: OutputFormat | null =
    tool.workflow === 'to-jpg'
      ? 'image/jpeg'
      : ['remove-bg', 'signature-maker', 'signature-trim', 'signature-remove-bg', 'signature-png'].includes(
          tool.workflow
        )
      ? 'image/png'
      : null;

  const photoPreset = tool.workflow === 'photo-preset';
  const dedicatedPreset = tool.id === 'photo-35x45' || tool.id === 'photo-2x2';
  const physicalWorkflow = ['resize-physical', 'photo-size', 'signature-resize'].includes(tool.workflow);
  const isSignatureBgTool = tool.workflow === 'signature-remove-bg' || tool.workflow === 'signature-png';

  useEffect(() => {
    markRecentTool(tool.id);
    if (typeof window === 'undefined') return;
    const presetId = new URLSearchParams(window.location.search).get('preset');
    if (!presetId) return;
    const found = savedPresets().find(item => item.id === presetId && item.tool === tool.id);
    if (!found || !found.options) return;
    const presetOpts = found.options as Partial<ImageOptions>;
    setOptions(current => ({ ...current, ...presetOpts }));
    if (presetOpts.stageTransform) {
      setStageTransform(presetOpts.stageTransform);
    } else if (typeof presetOpts.angle === 'number' || presetOpts.flip) {
      setStageTransform(prev => ({
        ...prev,
        rotation: typeof presetOpts.angle === 'number' ? presetOpts.angle : prev.rotation,
        flipX: presetOpts.flip === 'horizontal',
      }));
    }
    setMessage(`Loaded saved preset "${found.name}".`);
  }, [tool.id]);

  // Consume single-file handoff from the homepage Unified Image Studio if present
  useEffect(() => {
    if (handoffCheckedRef.current) return;
    handoffCheckedRef.current = true;
    let active = true;
    void consumeHandoffFile().then(file => {
      if (!active || !file) return;
      if (tool.workflow === 'signature-maker') setSigInputMode('upload');
      void choose([file]).then(() => {
        if (active) setMessage(`Loaded "${file.name}" from the studio workspace.`);
      });
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Support pasting copied screenshots/images via Ctrl+V / Cmd+V directly into any tool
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
            if (tool.workflow === 'signature-maker') setSigInputMode('upload');
            void choose([named]);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool.workflow]);

  useEffect(() => {
    const syncOnline = () => setIsOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!sourceUrl) {
      setLoadedImage(null);
      setEdgeVarianceInfo(null);
      return;
    }
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      setLoadedImage(img);
      const natW = img.naturalWidth || img.width || 800;
      const natH = img.naturalHeight || img.height || 600;
      if (photoPreset) {
        const info = measureEdgeVariance(img, natW, natH);
        setEdgeVarianceInfo(info);
      }
      if (tool.workflow === 'signature-trim') {
        const autoBox = detectSignatureInkBounds(img, natW, natH, 42, 12);
        setOptions(current => ({
          ...current,
          cropX: autoBox.x,
          cropY: autoBox.y,
          cropWidth: autoBox.width,
          cropHeight: autoBox.height,
        }));
      }
    };
    img.src = sourceUrl;
    return () => {
      active = false;
    };
  }, [sourceUrl, photoPreset, tool.workflow]);

  // Live processed canvas for signature-remove-bg and signature-png so user sees real-time threshold, softness, recolor, and true pixel-restoring brush strokes on checkerboard
  useEffect(() => {
    if (!isSignatureBgTool || !loadedImage) {
      setProcessedSigCanvas(prev => {
        if (prev) releaseCanvas(prev);
        return null;
      });
      return;
    }

    const srcW = loadedImage.naturalWidth || loadedImage.width || 800;
    const srcH = loadedImage.naturalHeight || loadedImage.height || 400;
    const maxEdge = 1200;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(loadedImage, 0, 0, w, h);
    removeEdgeConnectedPaperBackground(
      ctx,
      w,
      h,
      options.amount ?? 42,
      undefined,
      options.softness ?? 28,
      true
    );

    if (options.recolorInk && options.inkColor) {
      const hex = options.inkColor.replace('#', '').trim();
      const num = Number.parseInt(hex.padEnd(6, '0').slice(0, 6), 16);
      if (Number.isFinite(num)) {
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3]! > 0) {
            d[i] = r;
            d[i + 1] = g;
            d[i + 2] = b;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }
    }

    const strokes = options.brushStrokes || [];
    if (strokes.length > 0) {
      applyBrushStrokesToCanvas(
        ctx,
        loadedImage,
        w,
        h,
        strokes,
        options.recolorInk ? options.inkColor : undefined,
        w / Math.max(1, srcW),
        h / Math.max(1, srcH)
      );
    }

    setProcessedSigCanvas(prev => {
      if (prev && prev !== canvas) {
        window.setTimeout(() => releaseCanvas(prev), 200);
      }
      return canvas;
    });
  }, [
    isSignatureBgTool,
    loadedImage,
    options.amount,
    options.softness,
    options.recolorInk,
    options.inkColor,
    options.brushStrokes,
  ]);

  // Live background replacement canvas for passport / ID photo presets so stage & A4 preview update in real time
  useEffect(() => {
    if (!photoPreset || !loadedImage || !options.replaceBackground) {
      setProcessedPhotoCanvas(prev => {
        if (prev) releaseCanvas(prev);
        return null;
      });
      return;
    }
    const srcW = loadedImage.naturalWidth || loadedImage.width || 800;
    const srcH = loadedImage.naturalHeight || loadedImage.height || 600;
    const maxEdge = 1000;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(loadedImage, 0, 0, w, h);
    removeEdgeConnectedPaperBackground(
      ctx,
      w,
      h,
      options.amount ?? 38,
      options.backgroundColor || '#ffffff',
      options.softness ?? 28,
      false
    );

    setProcessedPhotoCanvas(prev => {
      if (prev && prev !== canvas) {
        window.setTimeout(() => releaseCanvas(prev), 200);
      }
      return canvas;
    });
  }, [
    photoPreset,
    loadedImage,
    options.replaceBackground,
    options.amount,
    options.backgroundColor,
    options.softness,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const handleResize = () => {
      if (window.innerHeight - vv.height > 120) {
        setKeyboardOpen(true);
      } else {
        setKeyboardOpen(false);
      }
    };
    vv.addEventListener('resize', handleResize);
    return () => vv.removeEventListener('resize', handleResize);
  }, []);

  const handleStageTransformChange = useCallback(
    (next: StageTransform) => {
      setStageTransform(next);
      setOptions(prev => ({
        ...prev,
        zoom: next.scale,
        angle: next.rotation,
        flip: next.flipX ? 'horizontal' : prev.flip === 'vertical' ? 'vertical' : 'none',
        anchorX: Math.max(0, Math.min(1, 0.5 - next.x)),
        anchorY: Math.max(0, Math.min(1, (photoPreset ? 0.42 : 0.5) - next.y)),
        stageTransform: next,
      }));
    },
    [photoPreset]
  );

  useEffect(() => {
    const resetWindowDrag = () => {
      windowDragDepth.current = 0;
      dragDepth.current = 0;
      setIsWindowDragging(false);
      setIsDragging(false);
      setDraggedFileCount(0);
    };
    const onWindowDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      windowDragDepth.current += 1;
      setIsWindowDragging(true);
      const count = e.dataTransfer.items?.length || e.dataTransfer.files?.length || 1;
      setDraggedFileCount(count);
    };
    const onWindowDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
    };
    const onWindowDragLeave = () => {
      windowDragDepth.current = Math.max(0, windowDragDepth.current - 1);
      if (windowDragDepth.current === 0) resetWindowDrag();
    };
    const onWindowDrop = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
      resetWindowDrag();
    };
    window.addEventListener('dragenter', onWindowDragEnter);
    window.addEventListener('dragover', onWindowDragOver);
    window.addEventListener('dragleave', onWindowDragLeave);
    window.addEventListener('drop', onWindowDrop);
    window.addEventListener('dragend', resetWindowDrag);
    window.addEventListener('blur', resetWindowDrag);
    return () => {
      window.removeEventListener('dragenter', onWindowDragEnter);
      window.removeEventListener('dragover', onWindowDragOver);
      window.removeEventListener('dragleave', onWindowDragLeave);
      window.removeEventListener('drop', onWindowDrop);
      window.removeEventListener('dragend', resetWindowDrag);
      window.removeEventListener('blur', resetWindowDrag);
      if (dropPulseTimerRef.current) window.clearTimeout(dropPulseTimerRef.current);
    };
  }, []);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (padBlobTimerRef.current) window.clearTimeout(padBlobTimerRef.current);
      if (dropPulseTimerRef.current) window.clearTimeout(dropPulseTimerRef.current);
      objectUrls.current.forEach(url => URL.revokeObjectURL(url));
      objectUrls.current.clear();
    },
    []
  );

  function makeObjectUrl(blob: Blob) {
    const url = URL.createObjectURL(blob);
    objectUrls.current.add(url);
    return url;
  }

  const revokeObjectUrl = useCallback((url: string) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    objectUrls.current.delete(url);
  }, []);

  function cancelActiveJob(showCancelNote = false) {
    previewRun.current += 1;
    runSeqRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setWorking(false);
    setPreviewWorking(false);
    if (showCancelNote) {
      setMessage('Processing cancelled.');
      setProgress(0);
    }
  }

  const clearResults = useCallback(() => {
    previewRun.current += 1;
    setPreviewUrl(current => {
      if (current) revokeObjectUrl(current);
      return '';
    });
    setPreviewMeta(null);
    setLiveResult(null);
    setBatchBlob(null);
    setResults(current => {
      current.forEach(item => revokeObjectUrl(item.url));
      return [];
    });
  }, [revokeObjectUrl]);

  function clearSelection() {
    cancelActiveJob(false);
    setFiles([]);
    setSourceMeta(null);
    setSourceHasTransparency(false);
    setPadCanvasSource(null);
    setPadClearTrigger(t => t + 1);
    setIsPadActive(false);
    setEdgeVarianceInfo(null);
    setShowOriginalPreview(false);
    setSplitCompare(false);
    setIsDragging(false);
    dragDepth.current = 0;
    setSourceUrl(current => {
      if (current) revokeObjectUrl(current);
      return '';
    });
    clearResults();
  }

  // Handle direct drawing updates from SignaturePad (no separate "Use drawing" step needed)
  const handleSignaturePadChange = useCallback(
    (cleanCanvas: HTMLCanvasElement | null, hasContent: boolean) => {
      if (padBlobTimerRef.current) {
        window.clearTimeout(padBlobTimerRef.current);
        padBlobTimerRef.current = null;
      }

      if (!hasContent || !cleanCanvas) {
        setPadCanvasSource(prev => {
          if (prev) window.setTimeout(() => releaseCanvas(prev), 200);
          return null;
        });
        setIsPadActive(false);
        setFiles([]);
        setSourceMeta(null);
        clearResults();
        return;
      }

      // Create an immediate snapshot canvas for CanvasStage so dragging/scaling/rotating works immediately
      const snap = document.createElement('canvas');
      snap.width = cleanCanvas.width;
      snap.height = cleanCanvas.height;
      snap.getContext('2d')?.drawImage(cleanCanvas, 0, 0);

      setPadCanvasSource(prev => {
        if (prev) window.setTimeout(() => releaseCanvas(prev), 200);
        return snap;
      });
      setIsPadActive(true);
      setRatio(cleanCanvas.width / cleanCanvas.height);

      // Update File in background (debounced slightly) so live preview & direct export work seamlessly
      padBlobTimerRef.current = window.setTimeout(() => {
        cleanCanvas.toBlob(blob => {
          if (!blob) return;
          const drawnFile = new File([blob], 'drawn-signature.png', { type: 'image/png' });
          setFiles([drawnFile]);
          setSourceMeta({
            width: cleanCanvas.width,
            height: cleanCanvas.height,
            size: drawnFile.size,
            type: 'PNG',
            aspectRatio: '3:1',
            aspectDecimal: '3.00',
            megapixels: ((cleanCanvas.width * cleanCanvas.height) / 1_000_000).toFixed(2),
            orientation: 'Landscape',
            bitsPerPixel: ((drawnFile.size * 8) / (cleanCanvas.width * cleanCanvas.height)).toFixed(2),
          });
        }, 'image/png');
      }, 40);
    },
    [clearResults]
  );

  const effectiveOptions = useMemo<ImageOptions>(
    () => ({
      ...options,
      format: forcedType || options.format,
    }),
    [options, forcedType]
  );

  const targetBytes = useMemo(
    () => Math.round(Math.max(0, targetValue) * (targetUnit === 'MB' ? 1024 * 1024 : 1024)),
    [targetUnit, targetValue]
  );

  const calculatedPixels = useMemo(() => {
    const unit = options.unit || 'cm';
    const dpi = Number(options.dpi || 300);
    if (tool.workflow === 'signature-maker' && options.useCustomSize && unit === 'px') {
      return {
        width: Math.max(16, Math.round(Number(options.width || 600))),
        height: Math.max(16, Math.round(Number(options.height || 200))),
      };
    }
    return {
      width: pixelsFromPhysical(Number(options.physicalWidth || 0), unit, dpi),
      height: pixelsFromPhysical(Number(options.physicalHeight || 0), unit, dpi),
    };
  }, [
    options.unit,
    options.dpi,
    options.physicalWidth,
    options.physicalHeight,
    options.useCustomSize,
    options.width,
    options.height,
    tool.workflow,
  ]);

  const physicalReadout = useMemo(() => {
    const dpi = Math.max(36, Number(options.dpi || 300));
    const wPx = calculatedPixels.width;
    const hPx = calculatedPixels.height;
    const wMm = ((wPx / dpi) * 25.4).toFixed(1);
    const hMm = ((hPx / dpi) * 25.4).toFixed(1);
    const wIn = (wPx / dpi).toFixed(2);
    const hIn = (hPx / dpi).toFixed(2);
    return { wMm, hMm, wIn, hIn, dpi };
  }, [calculatedPixels.width, calculatedPixels.height, options.dpi]);

  const a4Layout = useMemo(() => {
    if (!photoPreset) return null;
    return computeA4GridLayout(
      calculatedPixels.width,
      calculatedPixels.height,
      Number(options.dpi || 300),
      options.a4Count ?? 8,
      options.a4MarginMm ?? 10,
      options.a4SpacingMm ?? 4
    );
  }, [
    photoPreset,
    calculatedPixels.width,
    calculatedPixels.height,
    options.dpi,
    options.a4Count,
    options.a4MarginMm,
    options.a4SpacingMm,
  ]);

  // Draw live A4 sheet miniature layout preview (and full-size A4 inspection modal when open)
  useEffect(() => {
    if (!photoPreset || !options.a4Sheet || !a4Layout) return;

    const renderA4Canvas = (canvas: HTMLCanvasElement | null, previewW: number, previewH: number) => {
      if (!canvas) return;
      canvas.width = previewW;
      canvas.height = previewH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, previewW, previewH);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, previewW - 1, previewH - 1);

      const scaleX = previewW / Math.max(1, a4Layout.sheetW);
      const scaleY = previewH / Math.max(1, a4Layout.sheetH);

      const mX = a4Layout.marginPx * scaleX;
      const mY = a4Layout.marginPx * scaleY;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(mX, mY, previewW - mX * 2, previewH - mY * 2);
      ctx.restore();

      const a4TileSrc = processedPhotoCanvas || loadedImage;
      const a4SrcW =
        a4TileSrc instanceof HTMLCanvasElement
          ? a4TileSrc.width
          : a4TileSrc?.naturalWidth || a4TileSrc?.width || 1;
      const a4SrcH =
        a4TileSrc instanceof HTMLCanvasElement
          ? a4TileSrc.height
          : a4TileSrc?.naturalHeight || a4TileSrc?.height || 1;
      const photoFilter =
        (options.brightness ?? 100) !== 100 || (options.contrast ?? 100) !== 100
          ? `brightness(${options.brightness ?? 100}%) contrast(${options.contrast ?? 100}%)`
          : 'none';

      for (const tile of a4Layout.tiles) {
        const tx = tile.x * scaleX;
        const ty = tile.y * scaleY;
        const tw = tile.width * scaleX;
        const th = tile.height * scaleY;

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = previewW > 300 ? 1.2 : 0.8;
        ctx.strokeRect(tx - 0.5, ty - 0.5, tw + 1, th + 1);

        ctx.fillStyle = options.backgroundColor || '#dbeafe';
        ctx.fillRect(tx, ty, tw, th);

        if (a4TileSrc) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(tx, ty, tw, th);
          ctx.clip();
          ctx.translate(tx, ty);
          ctx.filter = photoFilter;
          drawTransformedImage(
            ctx,
            a4TileSrc,
            { width: a4SrcW, height: a4SrcH },
            { width: tw, height: th },
            stageTransform,
            'cover'
          );
          ctx.filter = 'none';
          ctx.restore();
        }
      }
    };

    renderA4Canvas(a4PreviewCanvasRef.current, 210, 297);
    if (showA4Modal) {
      renderA4Canvas(a4ModalCanvasRef.current, 420, 594);
    }
  }, [
    photoPreset,
    options.a4Sheet,
    options.backgroundColor,
    options.brightness,
    options.contrast,
    a4Layout,
    loadedImage,
    processedPhotoCanvas,
    stageTransform,
    showA4Modal,
    passportStep,
  ]);

  const proTip = useMemo(() => getProTip(tool), [tool]);

  const processOne = useCallback(
    async (
      file: File,
      signal?: AbortSignal,
      onProgress?: (pct: number) => void,
      isLivePreviewProxy = false
    ): Promise<ImageProcessResult> => {
      if (
        tool.workflow === 'compress' ||
        tool.workflow === 'compress-target' ||
        tool.workflow === 'signature-compress'
      ) {
        const mode: CompressionMode = tool.workflow === 'compress' ? compressMode : 'target';
        if (mode === 'target' && (!Number.isFinite(targetValue) || targetValue <= 0)) {
          throw new Error('Enter a target size greater than 0.');
        }
        const format = compressOutput === 'keep' ? sourceFormat(file) || 'image/webp' : compressOutput;
        return compressImage(file, {
          mode,
          targetBytes: mode === 'target' ? targetBytes : undefined,
          format,
          signal,
          onProgress,
        });
      }
      // During live preview of photo-preset, skip full-resolution A4 build and binary search so preview stays instant
      const runOpts: ImageOptions = isLivePreviewProxy && photoPreset
        ? {
            ...effectiveOptions,
            a4Sheet: false,
            targetKb: 0,
            signal,
            onProgress,
          }
        : {
            ...effectiveOptions,
            signal,
            onProgress,
          };
      return processImage(file, tool, runOpts);
    },
    [tool, compressMode, targetValue, targetBytes, compressOutput, effectiveOptions, photoPreset]
  );

  async function choose(selectedFiles: File[]) {
    clearSelection();
    setError('');
    setMessage('');
    setProgress(0);

    if (!selectedFiles.length) return;

    const firstCandidate = selectedFiles[0]!;
    if (firstCandidate.size === 0) {
      setError(`"${firstCandidate.name}" is empty (0 bytes). Please choose a valid image file.`);
      return;
    }

    const oversized = selectedFiles.find(file => file.size > maxMb * 1024 * 1024);
    if (oversized && selectedFiles.length === 1) {
      setError(
        `"${oversized.name}" (${formatBytes(oversized.size)}) exceeds the ${maxMb} MB browser limit. Please choose an image up to ${maxMb} MB.`
      );
      return;
    }

    const heicFile = selectedFiles.find(
      file => /\.hei[cf]$/i.test(file.name) || file.type === 'image/heic' || file.type === 'image/heif'
    );
    if (heicFile && selectedFiles.length === 1) {
      setError(
        `"${heicFile.name}" is in HEIC/HEIF format, which browsers cannot decode directly. Please convert or export it as JPG, PNG, or WebP first.`
      );
      return;
    }

    const isSupportedImage = (file: File) =>
      file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|svg|bmp|avif)$/i.test(file.name);

    let valid = selectedFiles.filter(
      file => isSupportedImage(file) && file.size > 0 && file.size <= maxMb * 1024 * 1024
    );

    if (!valid.length) {
      if (oversized) {
        setError(`Selected file exceeds the ${maxMb} MB limit. Please choose an image up to ${maxMb} MB.`);
      } else {
        setError(
          `"${firstCandidate.name}" is not a supported image format. Please choose a JPG, PNG, WebP, GIF, or SVG file.`
        );
      }
      return;
    }

    if (tool.workflow === 'jpg-to-png') {
      valid = valid.filter(file => file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name));
      if (!valid.length) {
        setError('JPG to PNG / WebP requires a JPG or JPEG source image.');
        return;
      }
    }

    if (singleRun && valid.length > 1) {
      setMessage('This workflow processes one image at a time; the first selected image was loaded.');
    }
    valid = valid.slice(0, runLimit);
    const first = valid[0]!;

    try {
      const dimensions = await imageDimensions(first);
      const hasAlpha = await detectFileTransparency(first).catch(() => false);
      setSourceHasTransparency(hasAlpha);
      setRatio(dimensions.width / dimensions.height);
      const divisor = gcd(dimensions.width, dimensions.height);
      const orientation =
        dimensions.width > dimensions.height
          ? 'Landscape'
          : dimensions.width < dimensions.height
          ? 'Portrait'
          : 'Square';
      const totalPixels = Math.max(1, dimensions.width * dimensions.height);
      setSourceMeta({
        width: dimensions.width,
        height: dimensions.height,
        size: first.size,
        type: (first.type || 'image/unknown').replace('image/', '').toUpperCase(),
        aspectRatio: `${Math.round(dimensions.width / divisor)}:${Math.round(dimensions.height / divisor)}`,
        aspectDecimal: (dimensions.width / dimensions.height).toFixed(2),
        megapixels: (totalPixels / 1_000_000).toFixed(2),
        orientation,
        bitsPerPixel: ((first.size * 8) / totalPixels).toFixed(2),
      });
      setOptions(current => {
        const srcFmt = sourceFormat(first);
        const preserve = ![
          'convert',
          'to-jpg',
          'jpg-to-png',
          'quality-check',
          'signature-maker',
          'signature-trim',
          'signature-remove-bg',
          'signature-png',
          'photo-preset',
        ].includes(tool.workflow);
        const nextFormat =
          tool.workflow === 'dpi'
            ? srcFmt === 'image/png'
              ? 'image/png'
              : 'image/jpeg'
            : preserve
            ? srcFmt || current.format
            : current.format;
        return {
          ...current,
          brushStrokes: [],
          ...(nextFormat ? { format: nextFormat } : {}),
          ...(tool.workflow === 'resize-px' ? { width: dimensions.width, height: dimensions.height } : {}),
          ...(tool.workflow === 'crop'
            ? { cropX: 0, cropY: 0, cropWidth: dimensions.width, cropHeight: dimensions.height }
            : {}),
          ...(tool.workflow === 'signature-trim'
            ? { cropX: 0, cropY: 0, cropWidth: dimensions.width, cropHeight: dimensions.height }
            : {}),
          ...(tool.workflow === 'text-overlay'
            ? { fontSize: Math.min(220, Math.max(24, Math.round(dimensions.width / 18))) }
            : {}),
        };
      });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : `"${first.name}" could not be decoded. The file may be corrupted or invalid.`
      );
      return;
    }

    setSourceUrl(current => {
      if (current) revokeObjectUrl(current);
      return makeObjectUrl(first);
    });
    setFiles(valid);
  }

  const workingRef = useRef(working);
  workingRef.current = working;

  // Clear stale exported results whenever settings change so real-time preview and instant downloads always reflect current controls
  useEffect(() => {
    if (workingRef.current) return;
    setBatchBlob(null);
    setResults(current => {
      if (!current.length) return current;
      current.forEach(item => revokeObjectUrl(item.url));
      return [];
    });
  }, [options, compressMode, targetValue, targetUnit, compressOutput, stageTransform, revokeObjectUrl]);

  // Real-time debounced (~180 ms) processing across all 30 tools so preview, KB telemetry, and instant export stay live
  useEffect(() => {
    if (!livePreview || working || !files[0]) return;
    const activeFile = files[0]!;
    const runId = ++previewRun.current;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        setPreviewWorking(true);
        try {
          const processed = await processOne(activeFile, controller.signal, undefined, true);
          if (runId !== previewRun.current || controller.signal.aborted) return;
          if (!validateExportResult(processed).ok) return;
          const nextUrl = makeObjectUrl(processed.blob);
          setPreviewUrl(current => {
            if (current) revokeObjectUrl(current);
            return nextUrl;
          });
          setPreviewMeta({
            width: processed.width,
            height: processed.height,
            size: processed.blob.size,
            type: processed.type,
          });
          const ext = outputExt(processed.type);
          const name = `${safeName(activeFile.name)}-${tool.id}.${ext}`;
          setLiveResult({
            ...processed,
            name,
            url: nextUrl,
            originalSize: activeFile.size,
          });
        } catch {
          // Ignore transient preview errors while typing
        } finally {
          if (runId === previewRun.current) setPreviewWorking(false);
        }
      })();
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [files, livePreview, processOne, working, revokeObjectUrl, tool.id]);

  async function run() {
    if (working) return;
    let activeFiles = files;

    // If user drew on SignaturePad and clicked Process immediately before the 60ms debounce completed:
    if (!activeFiles.length && tool.workflow === 'signature-maker' && padCanvasSource) {
      const blob = await new Promise<Blob | null>(resolve => padCanvasSource.toBlob(resolve, 'image/png'));
      if (blob) {
        const drawnFile = new File([blob], 'drawn-signature.png', { type: 'image/png' });
        setFiles([drawnFile]);
        activeFiles = [drawnFile];
      }
    }

    if (!activeFiles.length) {
      setError(
        tool.workflow === 'signature-maker'
          ? 'Please draw a signature on the pad or upload a signature image first.'
          : 'Please select or drop an image file first before processing.'
      );
      return;
    }

    cancelActiveJob(false);
    const currentSeq = ++runSeqRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setWorking(true);
    setError('');
    setMessage('');
    setProgress(5);
    clearResults();

    try {
      const selected = activeFiles.slice(0, runLimit);
      const processedItems: ProcessedItem[] = [];

      for (let index = 0; index < selected.length; index++) {
        if (controller.signal.aborted || currentSeq !== runSeqRef.current) {
          throw new Error('Processing cancelled.');
        }
        const file = selected[index]!;
        const processed = await processOne(
          file,
          controller.signal,
          pct => {
            if (currentSeq === runSeqRef.current && selected.length === 1) {
              setProgress(Math.max(10, Math.min(95, pct)));
            }
          },
          false
        );
        if (controller.signal.aborted || currentSeq !== runSeqRef.current) {
          throw new Error('Processing cancelled.');
        }
        const exportCheck = validateExportResult(processed);
        if (!exportCheck.ok) {
          throw new Error(exportCheck.error);
        }
        const ext = outputExt(processed.type);
        const suffix = options.a4Sheet ? `${tool.id}-a4-sheet` : tool.id;
        const name = `${safeName(file.name)}-${suffix}.${ext}`;
        const url = makeObjectUrl(processed.blob);
        const item = { ...processed, name, url, originalSize: file.size };
        processedItems.push(item);
        setResults(current => [...current, item]);
        setMessage(
          `${index + 1} of ${selected.length} result${selected.length === 1 ? '' : 's'} ready.`
        );
        setProgress(Math.round(((index + 1) / selected.length) * 100));
        if (selected.length > 1) {
          await new Promise(resolve => window.setTimeout(resolve, 0));
        }
      }

      if (processedItems.length > 1) {
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        const usedNames = new Set<string>();
        for (const item of processedItems) {
          let fileName = item.name;
          let dup = 2;
          while (usedNames.has(fileName)) {
            const dot = item.name.lastIndexOf('.');
            fileName =
              dot > 0 ? `${item.name.slice(0, dot)}-${dup}${item.name.slice(dot)}` : `${item.name}-${dup}`;
            dup++;
          }
          usedNames.add(fileName);
          zip.file(fileName, item.blob);
        }
        const blob = await zip.generateAsync({
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 },
        });
        if (controller.signal.aborted || currentSeq !== runSeqRef.current) {
          throw new Error('Processing cancelled.');
        }
        setBatchBlob(blob);
      }

      const notes = processedItems.map(item => item.note).filter(Boolean);
      setMessage(
        notes[0] || `${processedItems.length} result${processedItems.length === 1 ? '' : 's'} ready.`
      );
    } catch (reason) {
      if (currentSeq !== runSeqRef.current) return;
      const msg = reason instanceof Error ? reason.message : 'Image processing failed.';
      if (msg === 'Processing cancelled.') {
        setMessage('Processing cancelled.');
      } else {
        setError(msg);
      }
    } finally {
      if (currentSeq === runSeqRef.current) {
        setWorking(false);
        setProgress(100);
      }
    }
  }

  function resetSettings() {
    cancelActiveJob(false);
    const base = baseOptions(tool);
    if (sourceMeta && (tool.workflow === 'crop' || tool.workflow === 'signature-trim')) {
      base.cropX = 0;
      base.cropY = 0;
      base.cropWidth = sourceMeta.width;
      base.cropHeight = sourceMeta.height;
    }
    setOptions(base);
    setStageTransform({
      ...DEFAULT_TRANSFORM,
      rotation: tool.workflow === 'rotate' ? 90 : 0,
    });
    setCompressMode(tool.workflow === 'compress' ? 'auto' : 'target');
    setTargetValue(tool.workflow === 'signature-compress' ? 20 : 100);
    setTargetUnit('KB');
    setCompressOutput(tool.workflow === 'signature-compress' ? 'image/jpeg' : 'keep');
    setError('');
    setMessage('');
    clearResults();
  }

  function processAnother() {
    clearSelection();
    setError('');
    setMessage('');
    setProgress(0);
    if (inputRef.current) inputRef.current.value = '';
  }

  function resizeWidth(value: number) {
    setOptions(current => ({
      ...current,
      width: value,
      ...(lockAspect && ratio > 0 ? { height: Math.max(1, Math.round(value / ratio)) } : {}),
    }));
  }

  function resizeHeight(value: number) {
    setOptions(current => ({
      ...current,
      height: value,
      ...(lockAspect && ratio > 0 ? { width: Math.max(1, Math.round(value * ratio)) } : {}),
    }));
  }

  function resizePhysicalWidth(value: number) {
    setOptions(current => ({
      ...current,
      physicalWidth: value,
      ...(lockAspect && ratio > 0
        ? {
            physicalHeight:
              (current.unit || 'cm') === 'px'
                ? Math.max(1, Math.round(value / ratio))
                : Math.max(0.1, Number((value / ratio).toFixed(2))),
          }
        : {}),
    }));
  }

  function resizePhysicalHeight(value: number) {
    setOptions(current => ({
      ...current,
      physicalHeight: value,
      ...(lockAspect && ratio > 0
        ? {
            physicalWidth:
              (current.unit || 'cm') === 'px'
                ? Math.max(1, Math.round(value * ratio))
                : Math.max(0.1, Number((value * ratio).toFixed(2))),
          }
        : {}),
    }));
  }

  function handleUnitChange(nextUnit: PhysicalUnit) {
    setOptions(current => {
      const prevUnit: PhysicalUnit = current.unit || tool.defaultUnit || tool.preset?.unit || 'cm';
      if (prevUnit === nextUnit) return current;
      const dpi = Number(current.dpi || 300);
      if (tool.workflow === 'signature-maker') {
        const curPxW =
          prevUnit === 'px'
            ? Number(current.width || 600)
            : pixelsFromPhysical(Number(current.physicalWidth || 5), prevUnit, dpi);
        const curPxH =
          prevUnit === 'px'
            ? Number(current.height || 200)
            : pixelsFromPhysical(Number(current.physicalHeight || 2), prevUnit, dpi);
        return {
          ...current,
          unit: nextUnit,
          width: Math.max(16, Math.round(curPxW)),
          height: Math.max(16, Math.round(curPxH)),
          physicalWidth: physicalFromPixels(curPxW, nextUnit, dpi),
          physicalHeight: physicalFromPixels(curPxH, nextUnit, dpi),
        };
      }
      const curPxW = pixelsFromPhysical(Number(current.physicalWidth || 3.5), prevUnit, dpi);
      const curPxH = pixelsFromPhysical(Number(current.physicalHeight || 4.5), prevUnit, dpi);
      return {
        ...current,
        unit: nextUnit,
        physicalWidth: physicalFromPixels(curPxW, nextUnit, dpi),
        physicalHeight: physicalFromPixels(curPxH, nextUnit, dpi),
      };
    });
  }

  const handleAutoTrimSignature = useCallback(() => {
    const src = loadedImage || padCanvasSource;
    if (!src) return;
    const w = sourceMeta?.width || (src instanceof HTMLCanvasElement ? src.width : src.naturalWidth) || 800;
    const h = sourceMeta?.height || (src instanceof HTMLCanvasElement ? src.height : src.naturalHeight) || 300;
    const box = detectSignatureInkBounds(src, w, h, options.amount ?? 42, options.trimMargin ?? 12);
    setOptions(current => ({
      ...current,
      cropX: box.x,
      cropY: box.y,
      cropWidth: box.width,
      cropHeight: box.height,
    }));
    setMessage(`Auto-trimmed to ink bounds: ${box.width} × ${box.height} px.`);
  }, [loadedImage, padCanvasSource, sourceMeta, options.amount, options.trimMargin]);

  function numberField(key: keyof ImageOptions, label: string, min = 0, max = 12000, step = 1) {
    const id = `field-${tool.id}-${String(key)}`;
    return (
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          aria-label={label}
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number(options[key] ?? 0)}
          onChange={event => setOptions(current => ({ ...current, [key]: Number(event.target.value) }))}
        />
      </div>
    );
  }

  function rangeField(key: keyof ImageOptions, label: string, min: number, max: number, step = 1) {
    const id = `range-${tool.id}-${String(key)}`;
    return (
      <div className="field">
        <div className="label-row">
          <label htmlFor={id}>{label}</label>
          <span>{Number(options[key] ?? 0)}</span>
        </div>
        <input
          id={id}
          aria-label={label}
          type="range"
          min={min}
          max={max}
          step={step}
          value={Number(options[key] ?? 0)}
          onChange={event => setOptions(current => ({ ...current, [key]: Number(event.target.value) }))}
        />
      </div>
    );
  }

  function applyCropPreset(presetRatio: number | 'full' | 'center80') {
    const w = sourceMeta?.width || Number(options.cropWidth || 800);
    const h = sourceMeta?.height || Number(options.cropHeight || 600);
    if (presetRatio === 'full') {
      setOptions(c => ({ ...c, cropX: 0, cropY: 0, cropWidth: w, cropHeight: h }));
      return;
    }
    if (presetRatio === 'center80') {
      const cw = Math.max(1, Math.round(w * 0.8));
      const ch = Math.max(1, Math.round(h * 0.8));
      setOptions(c => ({
        ...c,
        cropX: Math.round((w - cw) / 2),
        cropY: Math.round((h - ch) / 2),
        cropWidth: cw,
        cropHeight: ch,
      }));
      return;
    }
    let cw = w;
    let ch = h;
    if (w / h > presetRatio) cw = Math.max(1, Math.round(h * presetRatio));
    else ch = Math.max(1, Math.round(w / presetRatio));
    setOptions(c => ({
      ...c,
      cropX: Math.round((w - cw) / 2),
      cropY: Math.round((h - ch) / 2),
      cropWidth: cw,
      cropHeight: ch,
    }));
  }

  function handleSavePreset() {
    savePreset(`${tool.shortName} preset`, tool.id, options as unknown as Record<string, unknown>);
    setMessage('Settings saved to your local Presets list.');
  }

  async function shareResult(item: ProcessedItem) {
    try {
      const file = new File([item.blob], item.name, { type: item.type });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ title: tool.name, files: [file] });
      } else {
        downloadBlob(item.blob, item.name);
        setMessage('Direct file sharing is unavailable in this browser, so the result was downloaded.');
      }
    } catch (reason) {
      if ((reason as Error)?.name !== 'AbortError') setError('Sharing is not available for this result.');
    }
  }

  function extractDroppedFiles(dataTransfer: DataTransfer | null): File[] {
    if (!dataTransfer) return [];
    if (dataTransfer.files && dataTransfer.files.length > 0) {
      return Array.from(dataTransfer.files);
    }
    if (dataTransfer.items && dataTransfer.items.length > 0) {
      const collected: File[] = [];
      for (let i = 0; i < dataTransfer.items.length; i++) {
        const item = dataTransfer.items[i];
        if (item && item.kind === 'file') {
          const file = item.getAsFile();
          if (file) collected.push(file);
        }
      }
      return collected;
    }
    return [];
  }

  function handleDragEnter(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current += 1;
    if (event.dataTransfer?.types?.includes('Files')) {
      setIsDragging(true);
      const count = event.dataTransfer.items?.length || event.dataTransfer.files?.length || 1;
      setDraggedFileCount(count);
    }
  }

  function handleDragOver(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current = 0;
    windowDragDepth.current = 0;
    setIsDragging(false);
    setIsWindowDragging(false);
    setDraggedFileCount(0);
    const droppedFiles = extractDroppedFiles(event.dataTransfer);
    if (droppedFiles.length > 0) {
      setDropAccepted(true);
      if (dropPulseTimerRef.current) window.clearTimeout(dropPulseTimerRef.current);
      dropPulseTimerRef.current = window.setTimeout(() => setDropAccepted(false), 320);
      void choose(droppedFiles);
    }
  }

  const firstResult = results[0];
  const canUseLiveExport =
    !firstResult &&
    Boolean(liveResult) &&
    files.length === 1 &&
    !(photoPreset && (options.a4Sheet || Number(options.targetKb || 0) > 0));
  const activeExportResult = firstResult || (canUseLiveExport ? liveResult : null);
  const activeResultUrl = firstResult?.url || previewUrl;
  const savings = activeExportResult
    ? Math.round((1 - activeExportResult.blob.size / Math.max(1, activeExportResult.originalSize)) * 100)
    : null;
  const isCompressTool = ['compress', 'compress-target', 'signature-compress'].includes(tool.workflow);
  const memoryAdvisory =
    sourceMeta && (Number(sourceMeta.megapixels) > 12 || sourceMeta.size > 10 * 1024 * 1024);

  const effectiveOutFmt: OutputFormat =
    forcedType ||
    (isCompressTool
      ? compressOutput === 'keep'
        ? (files[0] && sourceFormat(files[0])) || 'image/jpeg'
        : compressOutput
      : options.format || 'image/jpeg');
  const showTransparencyWarning =
    sourceHasTransparency &&
    effectiveOutFmt === 'image/jpeg' &&
    !['remove-bg', 'signature-remove-bg', 'signature-png', 'signature-maker'].includes(tool.workflow);

  const nextToolHandoffs = useMemo(() => {
    const candidates: ToolId[] =
      tool.category === 'Signature'
        ? ['signature-size-reducer', 'signature-resize', 'signature-background-remover', 'compress-to-kb']
        : tool.category === 'Photo Size'
        ? ['compress-to-kb', 'dpi-changer', 'remove-metadata', 'resize']
        : tool.category === 'Optimize'
        ? ['resize', 'convert', 'remove-metadata', 'dpi-changer']
        : ['compress-to-kb', 'dpi-changer', 'remove-metadata', 'convert'];
    return candidates
      .filter(id => id !== tool.id)
      .map(id => TOOL_MAP.get(id))
      .filter((t): t is ImageTool => Boolean(t))
      .slice(0, 3);
  }, [tool.category, tool.id]);

  async function continueInTool(targetId: ToolId) {
    if (!activeExportResult) return;
    const nextFile = new File([activeExportResult.blob], activeExportResult.name, {
      type: activeExportResult.type,
    });
    await setHandoffFile(nextFile);
    router.push(`/${targetId}`);
  }

  const hasLoadedInput = files.length > 0 || Boolean(sourceUrl) || isPadActive;
  const currentWorkflowStep = !hasLoadedInput ? 1 : activeExportResult ? 3 : 2;

  const compressInsights = useMemo(() => {
    if (!isCompressTool || !activeExportResult || !sourceMeta) return null;
    const isTargetMode = tool.workflow !== 'compress' || compressMode === 'target';
    const downscaled =
      activeExportResult.width < sourceMeta.width || activeExportResult.height < sourceMeta.height;
    const sizeRatio = activeExportResult.blob.size / Math.max(1, sourceMeta.size);
    const outIsPng = activeExportResult.type === 'image/png';
    const targetMissed = isTargetMode && activeExportResult.targetReached === false;
    const heavyLoss = targetMissed || (downscaled && sizeRatio < 0.22) || sizeRatio < 0.08;
    const moderateLoss = !heavyLoss && (downscaled || sizeRatio < 0.35);

    return {
      isTargetMode,
      downscaled,
      outIsPng,
      targetMissed,
      level: heavyLoss ? ('heavy' as const) : moderateLoss ? ('balanced' as const) : ('high' as const),
      label: heavyLoss
        ? 'Heavy compression — inspect Before / After'
        : moderateLoss
        ? 'Balanced visual quality'
        : 'High visual clarity retained',
      detail: targetMissed
        ? `Could not reach ${targetValue} ${targetUnit} without unacceptable quality degradation. Closest achievable is ${formatBytes(activeExportResult.blob.size)}${outIsPng ? ' — PNG is lossless; switch to WebP or JPG for smaller files.' : '.'}`
        : downscaled
        ? `Resized from ${sourceMeta.width}×${sourceMeta.height} to ${activeExportResult.width}×${activeExportResult.height} px to stay safely within ${targetValue} ${targetUnit}.`
        : isTargetMode
        ? `Reached ${formatBytes(activeExportResult.blob.size)} at full ${activeExportResult.width}×${activeExportResult.height} px resolution.`
        : `Reduced by ${Math.max(0, savings ?? 0)}% while preserving original ${activeExportResult.width}×${activeExportResult.height} px dimensions.`,
    };
  }, [isCompressTool, activeExportResult, sourceMeta, tool.workflow, compressMode, targetValue, targetUnit, savings]);

  const actionLabel =
    isCompressTool
      ? 'Compress'
      : tool.workflow === 'convert' || tool.workflow === 'to-jpg' || tool.workflow === 'jpg-to-png'
      ? 'Convert'
      : tool.workflow === 'dpi'
      ? 'Set DPI'
      : tool.workflow === 'dimension-check' || tool.workflow === 'quality-check'
      ? 'Analyze & Export'
      : photoPreset && options.a4Sheet
      ? 'Generate A4 Sheet'
      : 'Process';
  const showQuality =
    !['signature-maker', 'signature-trim', 'signature-remove-bg', 'signature-png', 'dpi'].includes(
      tool.workflow
    ) &&
    (effectiveOptions.format === 'image/jpeg' || effectiveOptions.format === 'image/webp');

  const activeStageSource: CanvasImageSource | null =
    isSignatureBgTool && processedSigCanvas
      ? processedSigCanvas
      : photoPreset && options.replaceBackground && processedPhotoCanvas
      ? processedPhotoCanvas
      : tool.workflow === 'signature-maker' && isPadActive && padCanvasSource
      ? padCanvasSource
      : loadedImage;

  const activeStageSourceW =
    isSignatureBgTool && processedSigCanvas
      ? processedSigCanvas.width
      : photoPreset && options.replaceBackground && processedPhotoCanvas
      ? processedPhotoCanvas.width
      : tool.workflow === 'signature-maker' && isPadActive && padCanvasSource
      ? padCanvasSource.width
      : sourceMeta?.width || loadedImage?.naturalWidth || 800;

  const activeStageSourceH =
    isSignatureBgTool && processedSigCanvas
      ? processedSigCanvas.height
      : photoPreset && options.replaceBackground && processedPhotoCanvas
      ? processedPhotoCanvas.height
      : tool.workflow === 'signature-maker' && isPadActive && padCanvasSource
      ? padCanvasSource.height
      : sourceMeta?.height || loadedImage?.naturalHeight || 600;

  const stageCanvasFilter = useMemo(() => {
    if (tool.workflow === 'photo-editor') {
      const b = options.brightness ?? 100;
      const c = options.contrast ?? 100;
      const s = options.saturation ?? 100;
      const blur = options.blur ?? 0;
      if (b !== 100 || c !== 100 || s !== 100 || blur !== 0) {
        return `brightness(${b}%) contrast(${c}%) saturate(${s}%) blur(${blur}px)`;
      }
      return undefined;
    }
    if (photoPreset) {
      const b = options.brightness ?? 100;
      const c = options.contrast ?? 100;
      if (b !== 100 || c !== 100) {
        return `brightness(${b}%) contrast(${c}%)`;
      }
    }
    return undefined;
  }, [tool.workflow, photoPreset, options.brightness, options.contrast, options.saturation, options.blur]);

  const stageTextOverlay = useMemo(() => {
    if (tool.workflow !== 'text-overlay') return undefined;
    return {
      text: options.text || 'Sample Text',
      fontSize: options.fontSize ?? 48,
      color: options.color || '#ffffff',
      opacity: options.opacity ?? 0.85,
      position: options.position || 'center',
    };
  }, [tool.workflow, options.text, options.fontSize, options.color, options.opacity, options.position]);

  const stageAspectRatio = useMemo(() => {
    if (photoPreset) return calculatedPixels.width / Math.max(1, calculatedPixels.height);
    if (tool.workflow === 'aspect-crop') return (options.ratioWidth || 1) / Math.max(1, options.ratioHeight || 1);
    if (tool.workflow === 'signature-maker') {
      return options.useCustomSize ? calculatedPixels.width / Math.max(1, calculatedPixels.height) : 3;
    }
    if (tool.workflow === 'signature-resize' || physicalWorkflow) {
      return calculatedPixels.width / Math.max(1, calculatedPixels.height);
    }
    if (tool.workflow === 'rotate') {
      const deg = ((stageTransform.rotation % 360) + 360) % 360;
      const rad = (deg * Math.PI) / 180;
      const rotW = activeStageSourceW * Math.abs(Math.cos(rad)) + activeStageSourceH * Math.abs(Math.sin(rad));
      const rotH = activeStageSourceW * Math.abs(Math.sin(rad)) + activeStageSourceH * Math.abs(Math.cos(rad));
      return rotW / Math.max(1, rotH);
    }
    return activeStageSourceW / Math.max(1, activeStageSourceH);
  }, [
    photoPreset,
    calculatedPixels.width,
    calculatedPixels.height,
    tool.workflow,
    options.ratioWidth,
    options.ratioHeight,
    options.useCustomSize,
    physicalWorkflow,
    stageTransform.rotation,
    activeStageSourceW,
    activeStageSourceH,
  ]);

  const activeCropBox: CropBox = {
    x: options.cropX ?? 0,
    y: options.cropY ?? 0,
    width: options.cropWidth || activeStageSourceW,
    height: options.cropHeight || activeStageSourceH,
  };

  return (
    <div className="image-editor editor-shell">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {working
          ? `Processing image (${progress}%)...`
          : firstResult
          ? `Processed ${firstResult.name}, ${firstResult.width} by ${firstResult.height} pixels`
          : error || message || ''}
      </div>
      <section className="editor-preview panel">
        <ol className="editor-step-strip" aria-label="Workflow steps">
          <li className={currentWorkflowStep >= 1 ? (currentWorkflowStep > 1 ? 'done' : 'active') : ''}>
            <span className="step-dot">1</span>
            <span>{tool.workflow === 'signature-maker' ? 'Draw or upload' : 'Upload image'}</span>
          </li>
          <li className={currentWorkflowStep >= 2 ? (currentWorkflowStep > 2 ? 'done' : 'active') : ''}>
            <span className="step-dot">2</span>
            <span>Adjust settings</span>
          </li>
          <li className={currentWorkflowStep === 3 ? 'active' : ''}>
            <span className="step-dot">3</span>
            <span>Verify &amp; download</span>
          </li>
        </ol>

        {isOffline ? (
          <div
            className="notice"
            role="status"
            aria-live="polite"
            style={{ marginTop: 0, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <WifiOff size={15} />
            <span>Offline mode active — local browser image processing continues to work normally.</span>
          </div>
        ) : null}

        {memoryAdvisory ? (
          <div className="notice warning memory-advisory" role="status">
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Large image detected ({sourceMeta?.megapixels} MP · {sourceMeta ? formatBytes(sourceMeta.size) : ''}).
              To prevent mobile browser crashes, processing is safely capped at 16.7 MP — JPG or WebP output is recommended.
            </span>
          </div>
        ) : null}

        {showTransparencyWarning ? (
          <div className="notice warning" role="status" style={{ marginTop: 0, marginBottom: 10 }}>
            Transparent pixels detected — JPG export flattens transparent areas to white. Switch to PNG or WebP to preserve transparency.
          </div>
        ) : null}

        {tool.workflow === 'signature-maker' ? (
          <div className="sig-mode-switcher" role="tablist" aria-label="Signature input method">
            <button
              type="button"
              role="tab"
              aria-selected={sigInputMode === 'draw'}
              className={`sig-mode-btn ${sigInputMode === 'draw' ? 'active' : ''}`}
              onClick={() => setSigInputMode('draw')}
            >
              <PenTool size={15} /> Draw Signature
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sigInputMode === 'upload'}
              className={`sig-mode-btn ${sigInputMode === 'upload' ? 'active' : ''}`}
              onClick={() => setSigInputMode('upload')}
            >
              <UploadCloud size={15} /> Upload Scanned Photo
            </button>
          </div>
        ) : null}

        {tool.workflow === 'signature-maker' && sigInputMode === 'draw' ? (
          <div className="sig-pad-wrapper">
            <SignaturePad onSignatureChange={handleSignaturePadChange} clearTrigger={padClearTrigger} />
            {isPadActive ? (
              <div className="sig-clear-guard">
                {!confirmClearSig ? (
                  <button
                    type="button"
                    className="btn compact"
                    onClick={() => setConfirmClearSig(true)}
                  >
                    <Trash2 size={14} /> Reset drawn signature
                  </button>
                ) : (
                  <div className="sig-clear-confirm" role="alert">
                    <span>Clear your current drawing?</span>
                    <button
                      type="button"
                      className="btn compact danger-solid"
                      onClick={() => {
                        setConfirmClearSig(false);
                        clearSelection();
                      }}
                    >
                      Yes, clear
                    </button>
                    <button
                      type="button"
                      className="btn compact"
                      onClick={() => setConfirmClearSig(false)}
                    >
                      Keep it
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Compact file bar once loaded, or full dropzone if empty */}
        {files.length > 0 || sourceUrl ? (
          <div className="compact-file-bar" role="status" aria-label="Loaded image file">
            <div className="compact-file-info">
              <UploadCloud size={16} className="compact-file-icon" />
              <span className="compact-file-name" title={files[0]?.name || 'image'}>
                {files[0]?.name || 'Loaded image'}
              </span>
              <span className="compact-file-size">
                ({files[0] ? formatBytes(files[0].size) : sourceMeta ? formatBytes(sourceMeta.size) : ''})
              </span>
            </div>
            <div className="compact-file-actions">
              <button
                type="button"
                className="btn compact"
                onClick={() => {
                  if (tool.workflow === 'signature-maker') setSigInputMode('upload');
                  inputRef.current?.click();
                }}
                title="Change image file"
              >
                Change image
              </button>
              <button
                type="button"
                className="icon-button compact danger"
                onClick={clearSelection}
                title="Clear selected image"
                aria-label="Clear selected image"
              >
                <Trash2 size={16} />
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/*,.svg"
              multiple={!singleRun}
              hidden
              aria-label="Upload image file"
              onChange={event => {
                const chosen = Array.from(event.currentTarget.files || []);
                event.currentTarget.value = '';
                if (tool.workflow === 'signature-maker') setSigInputMode('upload');
                void choose(chosen);
              }}
            />
          </div>
        ) : tool.workflow !== 'signature-maker' || sigInputMode === 'upload' ? (
          <div
            className={`dropzone ${isDragging ? 'drag-active' : ''} ${
              isWindowDragging && !isDragging ? 'window-dragging' : ''
            } ${dropAccepted ? 'drop-accepted' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="dropzone-corners" aria-hidden="true">
              <span className="corner-tl" />
              <span className="corner-tr" />
              <span className="corner-bl" />
              <span className="corner-br" />
            </div>
            <div className="dropzone-icon-wrap">
              <UploadCloud size={26} />
            </div>
            <div>
              <b>
                {isDragging
                  ? draggedFileCount > 1 && !singleRun
                    ? `Release to upload ${Math.min(draggedFileCount, runLimit)} images`
                    : 'Release to upload image'
                  : isWindowDragging
                  ? 'Drop image into this zone'
                  : tool.workflow === 'signature-maker'
                  ? 'Drag & drop a scanned signature, click, or paste (Ctrl+V)'
                  : 'Drag & drop image here, click to choose, or paste (Ctrl+V)'}
              </b>
              <span>
                {isDragging
                  ? 'Instant local browser processing · Files never leave your device'
                  : `JPG, PNG, WebP, GIF or SVG · up to ${maxMb} MB${
                      !singleRun ? ` · up to ${runLimit} files` : ''
                    }`}
              </span>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/*,.svg"
              multiple={!singleRun}
              hidden
              aria-label="Upload image file"
              onChange={event => {
                const chosen = Array.from(event.currentTarget.files || []);
                event.currentTarget.value = '';
                void choose(chosen);
              }}
            />
          </div>
        ) : null}

        <div className="preview-toolbar">
          <div>
            <span className="eyebrow">Input &amp; preview</span>
            <div className="small muted preview-subtitle">
              {files.length
                ? files[0]!.name
                : isPadActive
                ? 'Live drawn signature on page preview'
                : 'Choose an image to begin editing'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {sourceUrl && activeResultUrl ? (
              <>
                <button
                  type="button"
                  className="btn compact"
                  onClick={() => {
                    setSplitCompare(false);
                    setShowOriginalPreview(v => !v);
                  }}
                >
                  {showOriginalPreview ? 'Show result' : 'Compare original'}
                </button>
                <button
                  type="button"
                  className={`btn compact ${splitCompare ? 'primary' : ''}`}
                  onClick={() => {
                    setShowOriginalPreview(false);
                    setSplitCompare(v => !v);
                  }}
                >
                  <Columns2 size={14} /> {splitCompare ? 'Single view' : 'Before / After'}
                </button>
              </>
            ) : null}
            {photoPreset && (sourceUrl || activeStageSource) ? (
              <button
                type="button"
                className={`btn compact ${showFaceGuide ? 'primary' : ''}`}
                onClick={() => setShowFaceGuide(v => !v)}
                title="Toggle head and shoulders visual framing aid"
              >
                <ScanFace size={14} /> Visual aid guides
              </button>
            ) : null}
            {(isSignatureBgTool || tool.workflow === 'signature-maker' || tool.workflow === 'signature-trim') &&
            activeStageSource ? (
              <div className="backdrop-switcher" role="group" aria-label="Preview backdrop inspector">
                <button
                  type="button"
                  className={sigBackdrop === 'checker' ? 'active' : ''}
                  onClick={() => setSigBackdrop('checker')}
                  title="Inspect transparency on checkerboard"
                >
                  Checker
                </button>
                <button
                  type="button"
                  className={sigBackdrop === 'white' ? 'active' : ''}
                  onClick={() => setSigBackdrop('white')}
                  title="Inspect on white paper"
                >
                  White
                </button>
                <button
                  type="button"
                  className={sigBackdrop === 'dark' ? 'active' : ''}
                  onClick={() => setSigBackdrop('dark')}
                  title="Inspect on dark background to spot faint halo edges"
                >
                  Dark
                </button>
              </div>
            ) : null}
            <label className="preview-toggle">
              <input
                type="checkbox"
                checked={livePreview}
                onChange={event => setLivePreview(event.target.checked)}
              />
              Live preview
            </label>
          </div>
        </div>

        {/* Interactive CanvasStage for photo-preset, signature tools, crop, rotate, photo-editor, text-overlay, and resize */}
        {isInteractiveStageTool && activeStageSource && !splitCompare && !showOriginalPreview ? (
          <CanvasStage
            imageSource={activeStageSource}
            sourceWidth={activeStageSourceW}
            sourceHeight={activeStageSourceH}
            aspectRatio={stageAspectRatio}
            fitMode={photoPreset || tool.workflow === 'aspect-crop' ? 'cover' : 'fit'}
            transform={stageTransform}
            onChange={handleStageTransformChange}
            showGuides={photoPreset ? showFaceGuide : tool.workflow !== 'photo-editor' && tool.workflow !== 'text-overlay'}
            guideType={photoPreset ? 'face' : tool.workflow === 'signature-trim' || tool.workflow === 'crop' ? 'none' : 'grid'}
            backgroundColor={
              isSignatureBgTool || tool.workflow === 'signature-maker' || tool.workflow === 'signature-trim'
                ? sigBackdrop === 'dark'
                  ? '#0f172a'
                  : '#ffffff'
                : options.backgroundColor || '#ffffff'
            }
            checkerboard={
              (isSignatureBgTool || tool.workflow === 'signature-maker' || tool.workflow === 'signature-trim')
                ? sigBackdrop === 'checker' && !(tool.workflow === 'signature-maker' && options.transparentBackground === false)
                : false
            }
            cropMode={tool.workflow === 'signature-trim' || tool.workflow === 'crop'}
            cropBox={activeCropBox}
            onCropChange={box =>
              setOptions(c => ({
                ...c,
                cropX: box.x,
                cropY: box.y,
                cropWidth: box.width,
                cropHeight: box.height,
              }))
            }
            lockCropAspect={tool.workflow === 'signature-trim' ? lockAspect : false}
            onAutoTrim={tool.workflow === 'signature-trim' ? handleAutoTrimSignature : undefined}
            brushEnabled={isSignatureBgTool}
            brushStrokes={options.brushStrokes || []}
            onBrushStrokesChange={(strokes: BrushStroke[]) =>
              setOptions(c => ({ ...c, brushStrokes: strokes }))
            }
            brushLogicalSize={
              isSignatureBgTool && loadedImage
                ? {
                    width: loadedImage.naturalWidth || loadedImage.width || activeStageSourceW,
                    height: loadedImage.naturalHeight || loadedImage.height || activeStageSourceH,
                  }
                : undefined
            }
            flipY={tool.workflow === 'rotate' && options.flip === 'vertical'}
            canvasFilter={stageCanvasFilter}
            textOverlay={stageTextOverlay}
            ariaLabel={`Interactive stage for ${tool.name}`}
            onReset={resetSettings}
          />
        ) : (
          <div
            className={`preview-stage ${isDragging ? 'drag-active' : ''} ${
              isWindowDragging && !isDragging ? 'window-dragging' : ''
            } ${dropAccepted ? 'drop-accepted' : ''}`}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="dropzone-corners" aria-hidden="true">
              <span className="corner-tl" />
              <span className="corner-tr" />
              <span className="corner-bl" />
              <span className="corner-br" />
            </div>
            {sourceUrl ? (
              splitCompare && activeResultUrl ? (
                <div className="before-after-container">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={activeResultUrl} alt="Processed result preview" className="ba-after-img" />
                  <div className="ba-before-clip" style={{ clipPath: `inset(0 ${100 - comparePosition}% 0 0)` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sourceUrl} alt="Original source preview" className="ba-before-img" />
                  </div>
                  <div className="ba-divider" style={{ left: `${comparePosition}%` }} aria-hidden="true" />
                  <div className="preview-badge">Before ({comparePosition}%) / After</div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={comparePosition}
                    aria-label="Before and after comparison slider"
                    className="ba-slider"
                    onChange={e => setComparePosition(Number(e.target.value))}
                  />
                </div>
              ) : (
                <div className="preview-stage-inner">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={showOriginalPreview ? sourceUrl : activeResultUrl || sourceUrl}
                    alt="Selected image preview"
                  />
                  <div className="preview-badge">
                    {previewWorking
                      ? 'Updating live preview…'
                      : showOriginalPreview
                      ? 'Original source'
                      : firstResult
                      ? 'Processed result'
                      : previewUrl
                      ? 'Live result preview'
                      : 'Source preview'}
                  </div>
                </div>
              )
            ) : (
              <div
                className="preview-empty large"
                onClick={() => inputRef.current?.click()}
                style={{ cursor: 'pointer' }}
              >
                <div className="dropzone-icon-wrap large">
                  <UploadCloud size={30} />
                </div>
                <b>
                  {isDragging
                    ? draggedFileCount > 1 && !singleRun
                      ? `Release to load ${Math.min(draggedFileCount, runLimit)} images`
                      : 'Release to open image'
                    : isWindowDragging
                    ? 'Drop image here'
                    : tool.workflow === 'signature-maker'
                    ? 'Draw on the pad above or upload a signature'
                    : 'Drag & drop or choose an image'}
                </b>
                <span>
                  {isDragging
                    ? 'Ready for instant local processing'
                    : 'Preview and instant dimensions appear here immediately.'}
                </span>
              </div>
            )}
          </div>
        )}

        {photoPreset && (sourceUrl || activeStageSource) && showFaceGuide ? (
          <small className="muted" style={{ display: 'block', marginTop: 6, fontSize: 11 }}>
            Visual aid only: head oval, eye line, crown/chin, and centre lines help frame your portrait (not an official biometric compliance check).
          </small>
        ) : null}

        {/* Live cropped/trimmed output thumbnail for crop, signature-upload-crop, and signature-maker */}
        {(tool.workflow === 'signature-trim' || tool.workflow === 'crop' || tool.workflow === 'signature-maker') &&
        previewUrl ? (
          <div
            style={{
              marginTop: 10,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid #e2e8f0',
              background: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <span className="eyebrow">
                {tool.workflow === 'crop'
                  ? 'Live Cropped Output Preview'
                  : tool.workflow === 'signature-maker'
                  ? 'Live Exported Signature Preview'
                  : 'Live Cropped Signature Preview'}
              </span>
              <div style={{ fontSize: 12, color: '#334155', fontWeight: 600 }}>
                {previewMeta ? `${previewMeta.width} × ${previewMeta.height} px · ~${formatBytes(previewMeta.size)}` : ''}
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Live cropped output preview"
              style={{
                maxHeight: 54,
                maxWidth: 220,
                objectFit: 'contain',
                background: 'repeating-conic-gradient(#e2e8f0 0% 25%, #ffffff 0% 50%) 50% / 12px 12px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                padding: 4,
              }}
            />
          </div>
        ) : null}

        {/* Live Readout Bar for Passport / ID Photo Preset Tools */}
        {photoPreset ? (
          <div
            className="result-summary"
            role="status"
            aria-live="polite"
            aria-label="Live photo dimensions and size readout"
            style={{ marginTop: 10 }}
          >
            <div>
              <span>Pixel size</span>
              <b>
                {calculatedPixels.width} × {calculatedPixels.height} px
              </b>
            </div>
            <div>
              <span>Physical size</span>
              <b>
                {physicalReadout.wMm} × {physicalReadout.hMm} mm ({physicalReadout.wIn} × {physicalReadout.hIn} in)
              </b>
            </div>
            <div>
              <span>Print density</span>
              <b>{physicalReadout.dpi} DPI</b>
            </div>
            <div>
              <span>Estimated KB</span>
              <b className="positive">
                {firstResult
                  ? formatBytes(firstResult.blob.size)
                  : previewMeta
                  ? `~${formatBytes(previewMeta.size)}`
                  : Number(options.targetKb || 0) > 0
                  ? `≤ ${options.targetKb} KB target`
                  : 'Upload photo'}
              </b>
            </div>
          </div>
        ) : null}

        {sourceMeta && !firstResult && !photoPreset ? (
          <div className="result-summary" role="status" aria-live="polite" aria-label="Source image details">
            <div>
              <span>Source dimensions</span>
              <b>
                {sourceMeta.width} × {sourceMeta.height} px
              </b>
            </div>
            <div>
              <span>File size</span>
              <b>{formatBytes(sourceMeta.size)}</b>
            </div>
            <div>
              <span>Aspect ratio</span>
              <b>
                {sourceMeta.aspectRatio} ({sourceMeta.aspectDecimal})
              </b>
            </div>
            <div>
              <span>Format &amp; layout</span>
              <b>
                {sourceMeta.type} · {sourceMeta.orientation}
              </b>
            </div>
            <div>
              <span>Megapixels</span>
              <b>{sourceMeta.megapixels} MP</b>
            </div>
            {previewMeta ? (
              <div>
                <span>Live output</span>
                <b className="positive">
                  {previewMeta.width} × {previewMeta.height} px · {formatBytes(previewMeta.size)}
                  {savings !== null ? ` (${savings >= 0 ? `${savings}% smaller` : `${Math.abs(savings)}% larger`})` : ''}
                </b>
              </div>
            ) : null}
            {liveResult &&
            ['compress', 'compress-target', 'signature-compress'].includes(tool.workflow) ? (
              <div>
                <span>Live target</span>
                <b className={liveResult.targetReached ? 'positive' : 'target-miss'}>
                  {liveResult.targetReached === undefined
                    ? 'Automatic'
                    : liveResult.targetReached
                    ? 'Reached'
                    : 'Closest achievable'}
                </b>
              </div>
            ) : null}
          </div>
        ) : null}

        {firstResult ? (
          <div className="result-summary" role="status" aria-live="polite" aria-label="Processed output summary">
            <div>
              <span>Original size</span>
              <b>{formatBytes(firstResult.originalSize)}</b>
            </div>
            <div>
              <span>Result size</span>
              <b>{formatBytes(firstResult.blob.size)}</b>
            </div>
            <div>
              <span>Output</span>
              <b>
                {firstResult.width} × {firstResult.height} px
              </b>
            </div>
            <div>
              <span>Format</span>
              <b>{outputExt(firstResult.type).toUpperCase()}</b>
            </div>
            {savings !== null ? (
              <div>
                <span>Size change</span>
                <b className={savings >= 0 ? 'positive' : ''}>
                  {savings >= 0 ? `${savings}% smaller` : `${Math.abs(savings)}% larger`}
                </b>
              </div>
            ) : null}
            {['compress', 'compress-target', 'signature-compress'].includes(tool.workflow) ||
            (photoPreset && Number(options.targetKb || 0) > 0) ? (
              <div>
                <span>Target</span>
                <b className={firstResult.targetReached ? 'positive' : 'target-miss'}>
                  {firstResult.targetReached === undefined
                    ? 'Automatic'
                    : firstResult.targetReached
                    ? 'Reached'
                    : 'Closest achievable'}
                </b>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <aside className="editor-controls panel editor-panel">
        <div className="controls-head">
          <div>
            <span className="eyebrow">{tool.category}</span>
            <h2>{tool.name}</h2>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              className="btn compact"
              type="button"
              title="Save settings as preset"
              onClick={handleSavePreset}
            >
              Save preset
            </button>
            <button
              className="icon-button"
              type="button"
              title="Reset settings"
              aria-label="Reset settings"
              onClick={resetSettings}
            >
              <RotateCcw size={18} />
            </button>
          </div>
        </div>
        <p className="muted small tool-control-summary">{tool.summary}</p>

        {/* Mobile section tabs so controls are compact on smaller viewports */}
        <div className="mobile-control-tabs" role="tablist" aria-label="Editor controls navigation">
          <button
            type="button"
            role="tab"
            aria-selected={mobileControlTab === 'options'}
            className={`mobile-control-tab ${mobileControlTab === 'options' ? 'active' : ''}`}
            onClick={() => setMobileControlTab('options')}
          >
            Adjust &amp; Controls
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileControlTab === 'info'}
            className={`mobile-control-tab ${mobileControlTab === 'info' ? 'active' : ''}`}
            onClick={() => setMobileControlTab('info')}
          >
            Tips &amp; Info
          </button>
        </div>

        <div className={mobileControlTab === 'info' ? 'mobile-tab-hidden' : ''}>
        {tool.workflow === 'compress' ? (
          <div className="compress-controls">
            <div className="field">
              <label>Select compression method</label>
              <div className="compression-methods">
                <label className={`compression-method ${compressMode === 'auto' ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name={`compress-mode-${tool.id}`}
                    checked={compressMode === 'auto'}
                    onChange={() => setCompressMode('auto')}
                  />
                  <span>
                    <b>Auto</b>
                    <small>Smaller file with strong visual quality.</small>
                  </span>
                </label>
                <label className={`compression-method ${compressMode === 'target' ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name={`compress-mode-${tool.id}`}
                    checked={compressMode === 'target'}
                    onChange={() => setCompressMode('target')}
                  />
                  <span>
                    <b>Compress file to</b>
                    <small>Enter the KB or MB limit you need.</small>
                  </span>
                </label>
              </div>
            </div>
          </div>
        ) : null}

        {tool.workflow === 'compress-target' ||
        tool.workflow === 'signature-compress' ||
        (tool.workflow === 'compress' && compressMode === 'target') ? (
          <>
            <div className="target-size-row">
              <div className="field">
                <label htmlFor={`target-size-${tool.id}`}>Target size</label>
                <input
                  id={`target-size-${tool.id}`}
                  aria-label="Target size"
                  type="number"
                  min="1"
                  max={targetUnit === 'MB' ? 50 : 51200}
                  value={targetValue}
                  onChange={event => setTargetValue(Number(event.target.value))}
                />
              </div>
              <div className="field unit-field">
                <label htmlFor={`target-unit-${tool.id}`}>Unit</label>
                <select
                  id={`target-unit-${tool.id}`}
                  aria-label="Target size unit"
                  value={targetUnit}
                  onChange={event => setTargetUnit(event.target.value as TargetUnit)}
                >
                  <option value="KB">KB</option>
                  <option value="MB">MB</option>
                </select>
              </div>
            </div>
            <div className="target-preset-row">
              {(tool.workflow === 'signature-compress'
                ? [
                    [10, 'KB'],
                    [20, 'KB'],
                    [50, 'KB'],
                    [100, 'KB'],
                  ]
                : [
                    [20, 'KB'],
                    [50, 'KB'],
                    [100, 'KB'],
                    [200, 'KB'],
                    [500, 'KB'],
                  ]
              ).map(([value, unit]) => (
                <button
                  type="button"
                  key={`${value}${unit}`}
                  onClick={() => {
                    setTargetValue(Number(value));
                    setTargetUnit(unit as TargetUnit);
                  }}
                >
                  {value} {unit}
                </button>
              ))}
            </div>
            {tool.workflow === 'signature-compress' ? (
              <div
                className="calculated-size"
                role="status"
                aria-live="polite"
                style={{ marginTop: 6, marginBottom: 8 }}
              >
                <span>Live estimated size</span>
                <b className={previewMeta && previewMeta.size <= targetBytes ? 'positive' : ''}>
                  {previewWorking
                    ? 'Estimating…'
                    : firstResult
                    ? `${formatBytes(firstResult.blob.size)} (final)`
                    : previewMeta
                    ? `~${formatBytes(previewMeta.size)} (target ≤ ${targetValue} ${targetUnit})`
                    : `Target ≤ ${targetValue} ${targetUnit}`}
                </b>
              </div>
            ) : null}
          </>
        ) : null}

        {isCompressTool ? (
          <>
            {compressInsights ? (
              <div className={`quality-impact-card level-${compressInsights.level}`} role="status">
                <div className="quality-impact-head">
                  <strong>{compressInsights.label}</strong>
                  {sourceUrl && activeResultUrl ? (
                    <button
                      type="button"
                      className="btn compact"
                      onClick={() => {
                        setShowOriginalPreview(false);
                        setSplitCompare(v => !v);
                      }}
                    >
                      <Columns2 size={13} /> {splitCompare ? 'Exit Compare' : 'Compare'}
                    </button>
                  ) : null}
                </div>
                <p>{compressInsights.detail}</p>
                {(compressInsights.targetMissed || (compressInsights.outIsPng && compressInsights.isTargetMode)) ? (
                  <div className="quality-quick-fix">
                    <button
                      type="button"
                      className="btn compact primary"
                      onClick={() => setCompressOutput('image/webp')}
                    >
                      Switch to WebP (smallest)
                    </button>
                    <button
                      type="button"
                      className="btn compact"
                      onClick={() => setCompressOutput('image/jpeg')}
                    >
                      Switch to JPG
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="advanced-toggle-wrap">
              <button
                type="button"
                className="advanced-toggle-btn"
                aria-expanded={showCompressAdvanced}
                onClick={() => setShowCompressAdvanced(v => !v)}
              >
                <Sliders size={14} />
                <span>Output format &amp; advanced options</span>
                <small>{compressOutput === 'keep' ? 'Original format' : outputExt(compressOutput).toUpperCase()}</small>
              </button>
              {showCompressAdvanced ? (
                <div className="advanced-toggle-body">
                  <div className="field">
                    <label htmlFor={`compress-format-${tool.id}`}>Output format</label>
                    <select
                      id={`compress-format-${tool.id}`}
                      aria-label="Output format"
                      value={compressOutput}
                      onChange={event => setCompressOutput(event.target.value as CompressOutput)}
                    >
                      <option value="keep">Keep original format</option>
                      <option value="image/jpeg">JPG (best for photos &amp; portals)</option>
                      <option value="image/webp">WebP (smallest file size)</option>
                      <option value="image/png">PNG (lossless transparency)</option>
                    </select>
                  </div>
                </div>
              ) : null}
            </div>
          </>
        ) : null}

        {tool.workflow === 'resize-px' ? (
          <>
            <label className="check">
              <input
                type="checkbox"
                checked={lockAspect}
                onChange={event => setLockAspect(event.target.checked)}
              />
              Lock aspect ratio
            </label>
            <div className="row">
              <div className="field">
                <label htmlFor={`resize-w-${tool.id}`}>Width px</label>
                <input
                  id={`resize-w-${tool.id}`}
                  aria-label="Width px"
                  type="number"
                  min="1"
                  max="8192"
                  value={options.width || ''}
                  onChange={event => resizeWidth(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor={`resize-h-${tool.id}`}>Height px</label>
                <input
                  id={`resize-h-${tool.id}`}
                  aria-label="Height px"
                  type="number"
                  min="1"
                  max="8192"
                  value={options.height || ''}
                  onChange={event => resizeHeight(Number(event.target.value))}
                />
              </div>
            </div>
          </>
        ) : null}

        {physicalWorkflow ? (
          <>
            {tool.workflow === 'signature-resize' ? (
              <div className="field">
                <label>Example portal presets (examples, verify your portal&apos;s rules)</label>
                <div className="target-preset-row" style={{ marginBottom: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setRatio(6 / 2);
                      setOptions(c => ({ ...c, unit: 'cm', physicalWidth: 6, physicalHeight: 2, dpi: 300 }));
                    }}
                  >
                    6 × 2 cm (300 DPI)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRatio(3.5 / 1.5);
                      setOptions(c => ({ ...c, unit: 'cm', physicalWidth: 3.5, physicalHeight: 1.5, dpi: 200 }));
                    }}
                  >
                    3.5 × 1.5 cm (200 DPI)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRatio(140 / 60);
                      setOptions(c => ({ ...c, unit: 'px', physicalWidth: 140, physicalHeight: 60 }));
                    }}
                  >
                    140 × 60 px
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRatio(300 / 100);
                      setOptions(c => ({ ...c, unit: 'px', physicalWidth: 300, physicalHeight: 100 }));
                    }}
                  >
                    300 × 100 px
                  </button>
                </div>
                <small className="muted">
                  These presets are examples only — always verify your specific portal&apos;s rules before uploading.
                </small>
              </div>
            ) : null}
            <label className="check">
              <input
                type="checkbox"
                checked={lockAspect}
                onChange={event => setLockAspect(event.target.checked)}
              />
              Lock aspect ratio
            </label>
            <div className="field">
              <label htmlFor={`phys-unit-${tool.id}`}>Unit</label>
              {tool.workflow === 'resize-physical' ? (
                <div className="locked-format">
                  <Check size={16} />
                  <span>{(tool.defaultUnit || 'cm').toUpperCase()}</span>
                </div>
              ) : (
                <select
                  id={`phys-unit-${tool.id}`}
                  aria-label="Measurement unit"
                  value={options.unit || 'cm'}
                  onChange={event => handleUnitChange(event.target.value as PhysicalUnit)}
                >
                  <option value="px">Pixels</option>
                  <option value="cm">CM</option>
                  <option value="mm">MM</option>
                  <option value="in">Inches</option>
                </select>
              )}
            </div>
            <div className="row">
              <div className="field">
                <label htmlFor={`field-${tool.id}-physicalWidth`}>Width</label>
                <input
                  id={`field-${tool.id}-physicalWidth`}
                  aria-label="Width"
                  type="number"
                  min={0.01}
                  max={10000}
                  step={0.01}
                  value={Number(options.physicalWidth ?? 0)}
                  onChange={event => resizePhysicalWidth(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor={`field-${tool.id}-physicalHeight`}>Height</label>
                <input
                  id={`field-${tool.id}-physicalHeight`}
                  aria-label="Height"
                  type="number"
                  min={0.01}
                  max={10000}
                  step={0.01}
                  value={Number(options.physicalHeight ?? 0)}
                  onChange={event => resizePhysicalHeight(Number(event.target.value))}
                />
              </div>
            </div>
            {(options.unit || 'cm') !== 'px' ? numberField('dpi', 'DPI', 36, 1200, 1) : null}
            <div className="calculated-size" role="status" aria-live="polite">
              <span>Live pixel readout</span>
              <b>
                {calculatedPixels.width} × {calculatedPixels.height} px
                {(options.unit || 'cm') !== 'px' ? ` (${options.dpi || 300} DPI)` : ''}
              </b>
            </div>
          </>
        ) : null}

        {tool.workflow === 'crop' || tool.workflow === 'signature-trim' ? (
          <>
            {tool.workflow === 'signature-trim' ? (
              <>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={lockAspect}
                    onChange={event => setLockAspect(event.target.checked)}
                  />
                  Lock crop aspect ratio
                </label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <button
                    type="button"
                    className="btn compact primary"
                    onClick={handleAutoTrimSignature}
                    disabled={!loadedImage && !padCanvasSource}
                  >
                    <Scissors size={14} /> Auto-Trim Ink Bounds
                  </button>
                  <button
                    type="button"
                    className="btn compact"
                    onClick={() => applyCropPreset('full')}
                  >
                    Full Image
                  </button>
                </div>
              </>
            ) : (
              <div className="field">
                <label>Quick crop presets</label>
                <div className="target-preset-row">
                  <button type="button" onClick={() => applyCropPreset('full')}>
                    Full
                  </button>
                  <button type="button" onClick={() => applyCropPreset('center80')}>
                    Center 80%
                  </button>
                  <button type="button" onClick={() => applyCropPreset(1)}>
                    1:1 Square
                  </button>
                  <button type="button" onClick={() => applyCropPreset(3 / 4)}>
                    3:4 Portrait
                  </button>
                  <button type="button" onClick={() => applyCropPreset(35 / 45)}>
                    35:45 ID
                  </button>
                  <button type="button" onClick={() => applyCropPreset(16 / 9)}>
                    16:9 Wide
                  </button>
                </div>
              </div>
            )}
            <div className="row">
              {numberField('cropX', 'X (px)', 0)}
              {numberField('cropY', 'Y (px)', 0)}
            </div>
            <div className="row">
              {numberField('cropWidth', 'Width (px)', 1)}
              {numberField('cropHeight', 'Height (px)', 1)}
            </div>
            {tool.workflow === 'signature-trim' ? (
              <>
                {rangeField('trimMargin', 'Auto-trim padding (px)', 0, 100, 1)}
                <small className="muted">
                  Drag any of the 8 crop handles on the stage or click Auto-Trim Ink Bounds to snap tightly around your signature.
                </small>
              </>
            ) : null}
          </>
        ) : null}

        {tool.workflow === 'aspect-crop' ? (
          <>
            <div className="field">
              <label htmlFor={`aspect-ratio-${tool.id}`}>Aspect ratio</label>
              <select
                id={`aspect-ratio-${tool.id}`}
                aria-label="Aspect ratio"
                value={`${options.ratioWidth || 1}:${options.ratioHeight || 1}`}
                onChange={event => {
                  const [w, h] = event.target.value.split(':').map(Number);
                  setOptions(current => ({ ...current, ratioWidth: w, ratioHeight: h }));
                }}
              >
                <option value="1:1">1:1 Square</option>
                <option value="4:3">4:3</option>
                <option value="3:4">3:4 Portrait</option>
                <option value="16:9">16:9 Wide</option>
                <option value="9:16">9:16 Vertical</option>
                <option value="5:4">5:4</option>
              </select>
            </div>
            <div className="field">
              <div className="label-row">
                <label htmlFor={`range-${tool.id}-zoom`}>Zoom level</label>
                <span>{Number(stageTransform.scale).toFixed(2)}×</span>
              </div>
              <input
                id={`range-${tool.id}-zoom`}
                aria-label="Zoom level"
                type="range"
                min={0.25}
                max={2.5}
                step={0.05}
                value={stageTransform.scale}
                onChange={event => {
                  const scale = Number(event.target.value);
                  handleStageTransformChange({ ...stageTransform, scale });
                }}
              />
            </div>
            <div className="field">
              <div className="label-row">
                <label htmlFor={`range-${tool.id}-anchorX`}>Horizontal position</label>
                <span>{Math.round((options.anchorX ?? 0.5) * 100)}%</span>
              </div>
              <input
                id={`range-${tool.id}-anchorX`}
                aria-label="Horizontal position"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={options.anchorX ?? 0.5}
                onChange={event => {
                  const ax = Number(event.target.value);
                  handleStageTransformChange({ ...stageTransform, x: 0.5 - ax });
                }}
              />
            </div>
            <div className="field">
              <div className="label-row">
                <label htmlFor={`range-${tool.id}-anchorY`}>Vertical position</label>
                <span>{Math.round((options.anchorY ?? 0.5) * 100)}%</span>
              </div>
              <input
                id={`range-${tool.id}-anchorY`}
                aria-label="Vertical position"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={options.anchorY ?? 0.5}
                onChange={event => {
                  const ay = Number(event.target.value);
                  handleStageTransformChange({ ...stageTransform, y: 0.5 - ay });
                }}
              />
            </div>
          </>
        ) : null}

        {photoPreset ? (
          <>
            <div className="passport-step-tabs" role="tablist" aria-label="Passport workflow steps">
              <button
                type="button"
                role="tab"
                aria-selected={passportStep === 'size'}
                className={passportStep === 'size' ? 'active' : ''}
                onClick={() => setPassportStep('size')}
              >
                1. Size
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={passportStep === 'look'}
                className={passportStep === 'look' ? 'active' : ''}
                onClick={() => setPassportStep('look')}
              >
                2. Backdrop
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={passportStep === 'print'}
                className={passportStep === 'print' ? 'active' : ''}
                onClick={() => setPassportStep('print')}
              >
                3. Print &amp; KB
              </button>
            </div>

            {passportStep === 'size' ? (
              <>
                <div className="field">
                  <div className="label-row">
                    <label>Physical photo dimensions</label>
                    {!dedicatedPreset ? (
                      <div className="size-mode-toggle" role="group" aria-label="Preset or custom size">
                        <button
                          type="button"
                          className={!passportCustomSize ? 'active' : ''}
                          onClick={() => setPassportCustomSize(false)}
                        >
                          Presets
                        </button>
                        <button
                          type="button"
                          className={passportCustomSize ? 'active' : ''}
                          onClick={() => setPassportCustomSize(true)}
                        >
                          Custom
                        </button>
                      </div>
                    ) : null}
                  </div>
                  {dedicatedPreset ? (
                    <div className="locked-format">
                      <Check size={16} />
                      <span>
                        {tool.preset?.width} × {tool.preset?.height} {tool.preset?.unit}
                      </span>
                    </div>
                  ) : !passportCustomSize ? (
                    <div className="target-preset-row" style={{ marginBottom: '6px' }}>
                      {(tool.id === 'id-photo-maker'
                        ? [
                            { label: '25×35 mm (ID)', w: 25, h: 35, u: 'mm' as PhysicalUnit },
                            { label: '30×40 mm (Badge)', w: 30, h: 40, u: 'mm' as PhysicalUnit },
                            { label: '35×45 mm (Std)', w: 35, h: 45, u: 'mm' as PhysicalUnit },
                            { label: '50×70 mm (Card)', w: 50, h: 70, u: 'mm' as PhysicalUnit },
                          ]
                        : [
                            { label: '35×45 mm (India/UK/EU)', w: 35, h: 45, u: 'mm' as PhysicalUnit },
                            { label: '2×2 in (US Visa)', w: 2, h: 2, u: 'in' as PhysicalUnit },
                            { label: '3.5×4.5 cm', w: 3.5, h: 4.5, u: 'cm' as PhysicalUnit },
                            { label: '25×35 mm (Stamp)', w: 25, h: 35, u: 'mm' as PhysicalUnit },
                          ]
                      ).map(p => (
                        <button
                          key={p.label}
                          type="button"
                          className={
                            options.physicalWidth === p.w && options.physicalHeight === p.h && options.unit === p.u
                              ? 'active-preset'
                              : ''
                          }
                          onClick={() =>
                            setOptions(c => ({ ...c, physicalWidth: p.w, physicalHeight: p.h, unit: p.u }))
                          }
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className="row">
                        {numberField('physicalWidth', 'Width', 0.1, 500, 0.1)}
                        {numberField('physicalHeight', 'Height', 0.1, 500, 0.1)}
                      </div>
                      <div className="field">
                        <label htmlFor={`preset-unit-${tool.id}`}>Measurement unit</label>
                        <select
                          id={`preset-unit-${tool.id}`}
                          aria-label="Measurement unit"
                          value={options.unit || tool.preset?.unit || 'mm'}
                          onChange={event => handleUnitChange(event.target.value as PhysicalUnit)}
                        >
                          <option value="mm">MM</option>
                          <option value="cm">CM</option>
                          <option value="in">Inches</option>
                          <option value="px">Pixels</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>
                {numberField('dpi', 'DPI (Print & Portal Density)', 72, 1200, 1)}
                <div className="calculated-size">
                  <span>Single photo output</span>
                  <b>
                    {calculatedPixels.width} × {calculatedPixels.height} px · {physicalReadout.wMm} × {physicalReadout.hMm} mm
                  </b>
                </div>
              </>
            ) : null}

            {passportStep === 'look' ? (
              <>
                {rangeField('brightness', 'Brightness (%)', 50, 150, 1)}
                {rangeField('contrast', 'Contrast (%)', 50, 150, 1)}

                <div className="field">
                  <label htmlFor={`bg-color-${tool.id}`}>Background / Padding colour</label>
                  <div className="target-preset-row" style={{ marginBottom: '6px' }}>
                    {PHOTO_BG_PRESETS.map(p => (
                      <button
                        key={p.hex}
                        type="button"
                        onClick={() => setOptions(c => ({ ...c, backgroundColor: p.hex }))}
                        style={{
                          borderColor: (options.backgroundColor || '#ffffff').toLowerCase() === p.hex ? '#1769e8' : undefined,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <span
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: '50%',
                            background: p.hex,
                            border: '1px solid #94a3b8',
                            display: 'inline-block',
                          }}
                        />
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <input
                    id={`bg-color-${tool.id}`}
                    aria-label="Background colour"
                    type="color"
                    value={options.backgroundColor || '#ffffff'}
                    onChange={event => setOptions(current => ({ ...current, backgroundColor: event.target.value }))}
                  />
                </div>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(options.replaceBackground)}
                    onChange={event =>
                      setOptions(current => ({ ...current, replaceBackground: event.target.checked }))
                    }
                  />
                  Replace plain background (evenly lit solid walls only)
                </label>
                {edgeVarianceInfo?.highVariance ? (
                  <div
                    className="notice warning"
                    role="alert"
                    style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 4, marginBottom: 8 }}
                  >
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      Textured/busy border detected (edge variance {edgeVarianceInfo.variance}). Local edge-fill works cleanly only on plain, evenly lit walls — complex backgrounds are not AI-segmented.
                    </span>
                  </div>
                ) : null}
                {options.replaceBackground ? (
                  <>
                    {rangeField('amount', 'Background tolerance', 5, 220, 1)}
                    <small className="muted">
                      Tip: Keep tolerance moderate so hair and clothing edges remain crisp.
                    </small>
                  </>
                ) : null}
              </>
            ) : null}

            {passportStep === 'print' ? (
              <>
                {numberField('targetKb', 'Target KB limit (0 = no cap)', 0, 2048, 5)}
                <div className="target-preset-row" style={{ marginBottom: '8px' }}>
                  <button type="button" onClick={() => setOptions(c => ({ ...c, targetKb: 0 }))}>
                    No limit
                  </button>
                  <button type="button" onClick={() => setOptions(c => ({ ...c, targetKb: 20 }))}>
                    20 KB
                  </button>
                  <button type="button" onClick={() => setOptions(c => ({ ...c, targetKb: 50 }))}>
                    50 KB
                  </button>
                  <button type="button" onClick={() => setOptions(c => ({ ...c, targetKb: 100 }))}>
                    100 KB
                  </button>
                  <button type="button" onClick={() => setOptions(c => ({ ...c, targetKb: 200 }))}>
                    200 KB
                  </button>
                </div>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(options.a4Sheet)}
                    onChange={event => setOptions(current => ({ ...current, a4Sheet: event.target.checked }))}
                  />
                  Generate printable A4 photo sheet (with outside cut guides)
                </label>
                {options.a4Sheet ? (
                  <>
                    <div className="field">
                      <div className="label-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label htmlFor={`a4-count-${tool.id}`}>Photos on sheet</label>
                        {a4Layout && a4Layout.maxFit > 0 ? (
                          <button
                            type="button"
                            className="btn compact"
                            onClick={() => setOptions(current => ({ ...current, a4Count: 0 }))}
                            title={`Set count to maximum printable fit (${a4Layout.maxFit} photos)`}
                          >
                            <Grid size={13} /> Max fit ({a4Layout.maxFit})
                          </button>
                        ) : null}
                      </div>
                      <select
                        id={`a4-count-${tool.id}`}
                        aria-label="Photos on sheet"
                        value={options.a4Count ?? 8}
                        onChange={event => setOptions(current => ({ ...current, a4Count: Number(event.target.value) }))}
                      >
                        <option value="4">4 photos</option>
                        <option value="6">6 photos</option>
                        <option value="8">8 photos</option>
                        <option value="12">12 photos</option>
                        <option value="16">16 photos</option>
                        <option value="24">24 photos</option>
                        <option value="30">30 photos</option>
                        <option value="36">36 photos</option>
                        <option value="0">Max fit ({a4Layout?.maxFit || 'auto'} photos)</option>
                      </select>
                    </div>
                    <div className="row">
                      {numberField('a4MarginMm', 'Margin (mm)', 2, 30, 1)}
                      {numberField('a4SpacingMm', 'Gap / Spacing (mm)', 1, 20, 1)}
                    </div>

                    {a4Layout ? (
                      <div className="a4-mini-card">
                        <canvas
                          ref={a4PreviewCanvasRef}
                          aria-label="Live A4 sheet grid preview"
                          className="a4-mini-canvas"
                          onClick={() => setShowA4Modal(true)}
                          title="Click to inspect full A4 print preview"
                        />
                        <div className="a4-mini-meta">
                          <strong>A4 Sheet Layout ({a4Layout.placed} photos)</strong>
                          <span>
                            Grid: <b>{a4Layout.cols} × {a4Layout.rows}</b> (Max {a4Layout.maxFit})
                          </span>
                          <span>
                            Margin {options.a4MarginMm ?? 10} mm · Gap {options.a4SpacingMm ?? 4} mm
                          </span>
                          <span className={!a4Layout.hasOverlap && a4Layout.withinBounds ? 'a4-ok' : 'a4-warn'}>
                            {!a4Layout.hasOverlap && a4Layout.withinBounds
                              ? '✓ Cut guides outside photo edges'
                              : '⚠ Adjust photo size or margins'}
                          </span>
                          <button
                            type="button"
                            className="btn compact"
                            onClick={() => setShowA4Modal(true)}
                          >
                            <Maximize2 size={13} /> Inspect Full A4 Preview
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </>
            ) : null}

            <small className="muted passport-disclaimer">
              Official verification notice: Presets follow common dimensions, but passport and visa authorities enforce strict rules on head height, lighting, expression, and background. Always verify your portal&apos;s official checklist before submitting.
            </small>
          </>
        ) : null}

        {tool.workflow === 'dpi' ? (
          <>
            {numberField('dpi', 'DPI', 36, 1200, 1)}
            <small className="muted">Changes density metadata only; pixel dimensions remain unchanged.</small>
          </>
        ) : null}

        {tool.workflow === 'signature-maker' ? (
          <>
            <div className="field">
              <label>Export background</label>
              <div className="target-preset-row">
                <button
                  type="button"
                  onClick={() => setOptions(c => ({ ...c, transparentBackground: true }))}
                  style={{ borderColor: options.transparentBackground !== false ? '#1769e8' : undefined }}
                >
                  Transparent PNG
                </button>
                <button
                  type="button"
                  onClick={() => setOptions(c => ({ ...c, transparentBackground: false }))}
                  style={{ borderColor: options.transparentBackground === false ? '#1769e8' : undefined }}
                >
                  White background
                </button>
              </div>
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={options.autoTrim !== false}
                onChange={event => setOptions(current => ({ ...current, autoTrim: event.target.checked }))}
              />
              Auto-trim blank whitespace around signature
            </label>
            {options.autoTrim !== false ? (
              rangeField('trimMargin', 'Trim padding (px)', 0, 120, 1)
            ) : null}
            <label className="check">
              <input
                type="checkbox"
                checked={Boolean(options.useCustomSize)}
                onChange={event => setOptions(current => ({ ...current, useCustomSize: event.target.checked }))}
              />
              Set custom export size (px / cm / mm / in + DPI)
            </label>
            {options.useCustomSize ? (
              <>
                <div className="field">
                  <label htmlFor={`sig-unit-${tool.id}`}>Unit</label>
                  <select
                    id={`sig-unit-${tool.id}`}
                    aria-label="Signature size unit"
                    value={options.unit || 'px'}
                    onChange={event => handleUnitChange(event.target.value as PhysicalUnit)}
                  >
                    <option value="px">Pixels (px)</option>
                    <option value="cm">Centimetres (cm)</option>
                    <option value="mm">Millimetres (mm)</option>
                    <option value="in">Inches (in)</option>
                  </select>
                </div>
                {(options.unit || 'px') === 'px' ? (
                  <div className="row">
                    {numberField('width', 'Width (px)', 16, 4096, 1)}
                    {numberField('height', 'Height (px)', 16, 4096, 1)}
                  </div>
                ) : (
                  <div className="row">
                    {numberField('physicalWidth', `Width (${options.unit})`, 0.1, 500, 0.1)}
                    {numberField('physicalHeight', `Height (${options.unit})`, 0.1, 500, 0.1)}
                  </div>
                )}
                <div className="calculated-size">
                  <span>Export dimensions</span>
                  <b>
                    {calculatedPixels.width} × {calculatedPixels.height} px ({options.dpi || 300} DPI)
                  </b>
                </div>
              </>
            ) : null}
            {numberField('dpi', 'DPI metadata', 72, 1200, 1)}
          </>
        ) : null}

        {isSignatureBgTool ? (
          <>
            {rangeField('amount', 'Paper threshold', 5, 220, 1)}
            {rangeField('softness', 'Edge softness', 0, 100, 1)}
            <label className="check">
              <input
                type="checkbox"
                checked={Boolean(options.recolorInk)}
                onChange={event => setOptions(current => ({ ...current, recolorInk: event.target.checked }))}
              />
              Recolor signature ink
            </label>
            {options.recolorInk ? (
              <div className="field">
                <label htmlFor={`sig-ink-color-${tool.id}`}>Target ink color</label>
                <div className="target-preset-row" style={{ marginBottom: 6 }}>
                  {SIGNATURE_INK_PRESETS.map(p => (
                    <button
                      key={p.hex}
                      type="button"
                      onClick={() => setOptions(c => ({ ...c, inkColor: p.hex }))}
                      style={{
                        borderColor: (options.inkColor || '#0f172a').toLowerCase() === p.hex ? '#1769e8' : undefined,
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input
                  id={`sig-ink-color-${tool.id}`}
                  aria-label="Target ink color"
                  type="color"
                  value={options.inkColor || '#0f172a'}
                  onChange={event => setOptions(current => ({ ...current, inkColor: event.target.value }))}
                />
              </div>
            ) : null}
            <label className="check">
              <input
                type="checkbox"
                checked={options.autoTrim !== false}
                onChange={event => setOptions(current => ({ ...current, autoTrim: event.target.checked }))}
              />
              Auto-trim blank margins
            </label>
            {options.autoTrim !== false ? rangeField('trimMargin', 'Trim margin (px)', 0, 150, 1) : null}
            <small className="muted">
              Use the Eraser Brush or Restore Ink buttons on the stage toolbar above to touch up stamps, lines, or faint strokes with full Undo/Redo.
            </small>
          </>
        ) : null}

        {tool.workflow === 'rotate' ? (
          <>
            <div className="field">
              <label htmlFor={`rotate-angle-${tool.id}`}>Rotate</label>
              <select
                id={`rotate-angle-${tool.id}`}
                aria-label="Rotate"
                value={
                  [0, 90, 180, 270].includes(((Math.round(options.angle ?? 0) % 360) + 360) % 360)
                    ? ((Math.round(options.angle ?? 0) % 360) + 360) % 360
                    : 'custom'
                }
                onChange={event => {
                  if (event.target.value === 'custom') return;
                  const deg = Number(event.target.value);
                  setStageTransform(prev => ({ ...prev, rotation: deg }));
                  setOptions(current => ({
                    ...current,
                    angle: deg,
                    stageTransform: { ...stageTransform, rotation: deg },
                  }));
                }}
              >
                <option value="0">0° (flip only)</option>
                <option value="90">90° clockwise</option>
                <option value="180">180°</option>
                <option value="270">270° clockwise</option>
                {![0, 90, 180, 270].includes(((Math.round(options.angle ?? 0) % 360) + 360) % 360) ? (
                  <option value="custom">Custom ({Math.round(options.angle ?? 0)}°)</option>
                ) : null}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`rotate-flip-${tool.id}`}>Flip after rotation</label>
              <select
                id={`rotate-flip-${tool.id}`}
                aria-label="Flip after rotation"
                value={options.flip || 'none'}
                onChange={event => {
                  const nextFlip = event.target.value as ImageOptions['flip'];
                  const nextFlipX = nextFlip === 'horizontal';
                  setStageTransform(prev => ({ ...prev, flipX: nextFlipX }));
                  setOptions(current => ({
                    ...current,
                    flip: nextFlip,
                    stageTransform: { ...stageTransform, flipX: nextFlipX },
                  }));
                }}
              >
                <option value="none">No flip</option>
                <option value="horizontal">Flip horizontally</option>
                <option value="vertical">Flip vertically</option>
              </select>
            </div>
          </>
        ) : null}
        {tool.workflow === 'upscale' ? (
          <div className="field">
            <label htmlFor={`upscale-scale-${tool.id}`}>Scale</label>
            <select
              id={`upscale-scale-${tool.id}`}
              aria-label="Scale"
              value={options.amount}
              onChange={event => setOptions(current => ({ ...current, amount: Number(event.target.value) }))}
            >
              <option value="2">2×</option>
              <option value="3">3×</option>
              <option value="4">4×</option>
            </select>
          </div>
        ) : null}
        {tool.workflow === 'text-overlay' ? (
          <>
            <div className="field">
              <label htmlFor={`overlay-text-${tool.id}`}>Overlay text</label>
              <input
                id={`overlay-text-${tool.id}`}
                aria-label="Overlay text"
                maxLength={250}
                value={options.text || ''}
                onChange={event => setOptions(current => ({ ...current, text: event.target.value }))}
                placeholder="Enter your text here..."
              />
            </div>
            <div className="field">
              <label htmlFor={`overlay-pos-${tool.id}`}>Position</label>
              <select
                id={`overlay-pos-${tool.id}`}
                aria-label="Text position"
                value={options.position || 'center'}
                onChange={event =>
                  setOptions(current => ({
                    ...current,
                    position: event.target.value as ImageOptions['position'],
                  }))
                }
              >
                <option value="center">Center</option>
                <option value="top-left">Top left</option>
                <option value="top-right">Top right</option>
                <option value="bottom-left">Bottom left</option>
                <option value="bottom-right">Bottom right</option>
              </select>
            </div>
            <div className="row">
              {numberField('fontSize', 'Font size', 12, 500)}
              <div className="field">
                <label htmlFor={`overlay-color-${tool.id}`}>Text colour</label>
                <input
                  id={`overlay-color-${tool.id}`}
                  aria-label="Text colour"
                  type="color"
                  value={options.color || '#ffffff'}
                  onChange={event => setOptions(current => ({ ...current, color: event.target.value }))}
                />
              </div>
            </div>
            {rangeField('opacity', 'Opacity', 0.05, 1, 0.05)}
          </>
        ) : null}
        {tool.workflow === 'photo-editor' ? (
          <>
            <div className="field">
              <label>Quick adjustments</label>
              <div className="target-preset-row">
                <button
                  type="button"
                  onClick={() =>
                    setOptions(c => ({ ...c, brightness: 100, contrast: 100, saturation: 100, blur: 0 }))
                  }
                >
                  Reset 100%
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setOptions(c => ({ ...c, brightness: 112, contrast: 108, saturation: 105, blur: 0 }))
                  }
                >
                  Brighten
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setOptions(c => ({ ...c, brightness: 102, contrast: 122, saturation: 108, blur: 0 }))
                  }
                >
                  Crisp Contrast
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setOptions(c => ({ ...c, brightness: 105, contrast: 110, saturation: 0, blur: 0 }))
                  }
                >
                  B&amp;W
                </button>
              </div>
            </div>
            {rangeField('brightness', 'Brightness', 0, 200)}
            {rangeField('contrast', 'Contrast', 0, 200)}
            {rangeField('saturation', 'Saturation', 0, 200)}
            {rangeField('blur', 'Blur', 0, 30)}
          </>
        ) : null}
        {tool.workflow === 'dimension-check' ? (
          <div className="notice" role="status" aria-live="polite">
            {sourceMeta ? (
              <div style={{ display: 'grid', gap: 6 }}>
                <div>
                  <b>{sourceMeta.width} × {sourceMeta.height} px</b> · {sourceMeta.aspectRatio} ({sourceMeta.orientation}) · {sourceMeta.megapixels} MP · {formatBytes(sourceMeta.size)}
                </div>
                <div style={{ fontSize: 11.5, color: '#334155', display: 'grid', gap: 2 }}>
                  <span>Print size at 72 DPI: {(sourceMeta.width / 72).toFixed(2)} × {(sourceMeta.height / 72).toFixed(2)} in</span>
                  <span>Print size at 96 DPI: {(sourceMeta.width / 96).toFixed(2)} × {(sourceMeta.height / 96).toFixed(2)} in</span>
                  <span>Print size at 150 DPI: {((sourceMeta.width / 150) * 2.54).toFixed(1)} × {((sourceMeta.height / 150) * 2.54).toFixed(1)} cm</span>
                  <span>Print size at 300 DPI: {((sourceMeta.width / 300) * 2.54).toFixed(1)} × {((sourceMeta.height / 300) * 2.54).toFixed(1)} cm</span>
                </div>
              </div>
            ) : (
              'Upload an image to inspect actual dimensions, aspect ratio, orientation, and print sizes across DPIs.'
            )}
          </div>
        ) : null}
        {tool.workflow === 'quality-check' ? (
          <div className="notice" role="status" aria-live="polite">
            {sourceMeta ? (
              <div style={{ display: 'grid', gap: 4 }}>
                <div>
                  Source: <b>{formatBytes(sourceMeta.size)}</b> ({sourceMeta.type}) · {sourceMeta.bitsPerPixel} bits/px
                </div>
                {previewMeta ? (
                  <div>
                    Live {outputExt(previewMeta.type).toUpperCase()} ({Math.round(Number(options.quality || 0.82) * 100)}%):{' '}
                    <b>{formatBytes(previewMeta.size)}</b> (
                    {sourceMeta.size > 0
                      ? previewMeta.size <= sourceMeta.size
                        ? `${Math.round((1 - previewMeta.size / sourceMeta.size) * 100)}% smaller`
                        : `${Math.round((previewMeta.size / sourceMeta.size - 1) * 100)}% larger`
                      : '0%'}
                    )
                  </div>
                ) : null}
              </div>
            ) : (
              'Upload an image to analyze file size, format, dimensions, and test live browser compression reduction.'
            )}
          </div>
        ) : null}
        {tool.workflow === 'remove-metadata' ? (
          <div className="notice">
            The output is freshly encoded from visible pixels, so source EXIF/GPS metadata is stripped and verified clean.
          </div>
        ) : null}

        {!['compress', 'compress-target', 'signature-compress'].includes(tool.workflow) ? (
          tool.workflow === 'jpg-to-png' ? (
            <div className="field">
              <label htmlFor={`out-fmt-${tool.id}`}>Output format</label>
              <select
                id={`out-fmt-${tool.id}`}
                aria-label="Output format"
                value={options.format === 'image/webp' ? 'image/webp' : 'image/png'}
                onChange={event =>
                  setOptions(current => ({ ...current, format: event.target.value as OutputFormat }))
                }
              >
                <option value="image/png">PNG</option>
                <option value="image/webp">WebP</option>
              </select>
            </div>
          ) : tool.workflow === 'dpi' || photoPreset ? (
            <div className="field">
              <label htmlFor={`out-fmt-${tool.id}`}>Output format</label>
              <select
                id={`out-fmt-${tool.id}`}
                aria-label="Output format"
                value={options.format === 'image/png' ? 'image/png' : 'image/jpeg'}
                onChange={event =>
                  setOptions(current => ({ ...current, format: event.target.value as OutputFormat }))
                }
              >
                <option value="image/jpeg">JPG</option>
                <option value="image/png">PNG</option>
              </select>
            </div>
          ) : !forcedType ? (
            <div className="field">
              <label htmlFor={`out-fmt-${tool.id}`}>Output format</label>
              <select
                id={`out-fmt-${tool.id}`}
                aria-label="Output format"
                value={options.format}
                onChange={event =>
                  setOptions(current => ({ ...current, format: event.target.value as OutputFormat }))
                }
              >
                <option value="image/webp">WebP</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG</option>
              </select>
            </div>
          ) : (
            <div className="locked-format">
              <Check size={16} />
              <span>Output fixed to {outputExt(forcedType).toUpperCase()}</span>
            </div>
          )
        ) : null}

        {showQuality ? (
          <div className="field">
            <div className="label-row">
              <label htmlFor={`out-quality-${tool.id}`}>Output quality</label>
              <span>{Math.round(Number(options.quality || 0.9) * 100)}%</span>
            </div>
            <input
              id={`out-quality-${tool.id}`}
              aria-label="Output quality"
              type="range"
              min="10"
              max="100"
              value={Math.round(Number(options.quality || 0.9) * 100)}
              onChange={event =>
                setOptions(current => ({ ...current, quality: Number(event.target.value) / 100 }))
              }
            />
          </div>
        ) : null}

        {working ? (
          <div
            className="progress"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Processing ${progress}%`}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
        ) : null}

        <button className="btn primary action-big" type="button" disabled={working} onClick={() => void run()}>
          {working ? (
            <>
              <Sparkles size={18} /> Processing {progress}%
            </>
          ) : (
            <>
              <Play size={18} />
              {actionLabel}
            </>
          )}
        </button>

        {working ? (
          <button className="btn" type="button" onClick={() => cancelActiveJob(true)}>
            <X size={17} /> Cancel
          </button>
        ) : null}

        {error ? (
          <div className="error" role="alert" aria-live="assertive">
            {error}
          </div>
        ) : null}
        {message ? (
          <div
            className={`notice ${firstResult?.targetReached === false ? 'warning' : ''}`}
            role="status"
            aria-live="polite"
          >
            {message}
          </div>
        ) : null}

        {activeExportResult ? (
          <div className="result-ready" role="region" aria-live="polite" aria-label="Processed result download">
            <div>
              <Check size={16} />
              <div>
                <b>
                  {results.length > 1
                    ? 'Results ready'
                    : firstResult
                    ? 'Result ready'
                    : 'Live result ready'}
                </b>
                <span>
                  {results.length > 1
                    ? `${results.length} files processed`
                    : `${formatBytes(activeExportResult.blob.size)} · ${activeExportResult.width} × ${activeExportResult.height} px · ${outputExt(activeExportResult.type).toUpperCase()}`}
                </span>
              </div>
            </div>
            <div className="result-actions">
              {results.length <= 1 ? (
                <>
                  <button
                    type="button"
                    className="btn success desktop-only-action"
                    onClick={() => downloadBlob(activeExportResult.blob, activeExportResult.name)}
                  >
                    <Download size={18} /> Download
                  </button>
                  <a className="btn" href={activeExportResult.url} target="_blank" rel="noopener noreferrer">
                    <Eye size={18} /> Preview
                  </a>
                  <button type="button" className="btn" onClick={() => void shareResult(activeExportResult)}>
                    <Share2 size={18} /> Share
                  </button>
                </>
              ) : batchBlob ? (
                <button
                  type="button"
                  className="btn success desktop-only-action"
                  onClick={() => downloadBlob(batchBlob, `ajn-buzz-${tool.id}-${Date.now()}.zip`)}
                >
                  <FileArchive size={18} /> Download {results.length} results
                </button>
              ) : null}
              <button type="button" className="btn" onClick={processAnother}>
                <RefreshCcw size={18} /> Process another
              </button>
            </div>
            {results.length <= 1 && nextToolHandoffs.length > 0 ? (
              <div className="result-handoff">
                <span className="result-handoff-label">Continue with this result:</span>
                <div className="result-handoff-links">
                  {nextToolHandoffs.map(nextTool => (
                    <button
                      key={nextTool.id}
                      type="button"
                      className="result-handoff-btn"
                      onClick={() => void continueInTool(nextTool.id)}
                    >
                      {nextTool.shortName} <ArrowRight size={12} />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
        </div>

        <div className={mobileControlTab === 'options' ? 'mobile-tab-hidden' : ''}>
        <div className="pro-tip-box" role="note" aria-label={proTip.title}>
          <div className="pro-tip-head">
            <Lightbulb size={15} />
            <b>{proTip.title}</b>
          </div>
          <p>{proTip.tip}</p>
        </div>

        <div className="privacy-note-row">
          <div className="privacy-note">
            <ShieldMini />
            <div>
              <b>Browser-local processing</b>
              <span>Zero server uploads · No sign-in required.</span>
            </div>
          </div>
          <FeedbackModal toolId={tool.id} toolName={tool.name} />
        </div>
        </div>
      </aside>

      {/* Expandable Full A4 Print Sheet Preview Modal */}
      {showA4Modal && photoPreset && options.a4Sheet && a4Layout ? (
        <div
          className="ajn-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="a4-preview-modal-title"
          onClick={e => {
            if (e.target === e.currentTarget) setShowA4Modal(false);
          }}
        >
          <div className="ajn-modal-card a4-modal-card">
            <div className="ajn-modal-head">
              <div>
                <h3 id="a4-preview-modal-title">A4 Printable Photo Sheet Preview</h3>
                <p>
                  {a4Layout.placed} copies · {a4Layout.cols}×{a4Layout.rows} grid · {physicalReadout.wMm}×{physicalReadout.hMm} mm @ {physicalReadout.dpi} DPI
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Close A4 preview"
                onClick={() => setShowA4Modal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="a4-modal-stage">
              <canvas
                ref={a4ModalCanvasRef}
                aria-label="Full A4 print layout inspection canvas"
                className="a4-modal-canvas"
              />
            </div>
            <div className="a4-modal-foot">
              <span className="small muted">
                Dashed border marks printable margin ({options.a4MarginMm ?? 10} mm). Solid thin lines mark cut guides outside photo edges.
              </span>
              <div className="a4-modal-actions">
                <button type="button" className="btn compact" onClick={() => setShowA4Modal(false)}>
                  Close
                </button>
                <button
                  type="button"
                  className="btn primary compact"
                  onClick={() => {
                    setShowA4Modal(false);
                    void run();
                  }}
                >
                  <Play size={14} /> Generate A4 Sheet
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Sticky mobile bottom action bar: ONE primary action, single-line label, positioned above bottom nav */}
      <div
        className="mobile-editor-action-bar"
        role="region"
        aria-label="Primary tool action"
        style={{ display: keyboardOpen ? 'none' : undefined }}
      >
        {activeExportResult ? (
          results.length <= 1 ? (
            <>
              <button
                type="button"
                className="btn success primary-action-btn"
                onClick={() => downloadBlob(activeExportResult.blob, activeExportResult.name)}
                title={`Download ${activeExportResult.name}`}
              >
                <Download size={17} />
                <span className="single-line-label">Download · {formatBytes(activeExportResult.blob.size)}</span>
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={processAnother}
                title="Process another image"
                aria-label="Process another image"
              >
                <RefreshCcw size={16} />
              </button>
            </>
          ) : batchBlob ? (
            <>
              <button
                type="button"
                className="btn success primary-action-btn"
                onClick={() => downloadBlob(batchBlob, `ajn-buzz-${tool.id}-${Date.now()}.zip`)}
              >
                <FileArchive size={17} />
                <span className="single-line-label">Download ZIP ({results.length})</span>
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={processAnother}
                title="Process another image"
                aria-label="Process another image"
              >
                <RefreshCcw size={16} />
              </button>
            </>
          ) : null
        ) : working ? (
          <button type="button" className="btn primary-action-btn" onClick={() => cancelActiveJob(true)}>
            <X size={17} />
            <span className="single-line-label">Cancel ({progress}%)</span>
          </button>
        ) : (
          <button type="button" className="btn primary primary-action-btn" onClick={() => void run()}>
            <Play size={17} />
            <span className="single-line-label">{actionLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}

function ShieldMini() {
  return <span className="shield-mini">✓</span>;
}
