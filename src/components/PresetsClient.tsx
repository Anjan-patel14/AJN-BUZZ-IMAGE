'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Check, Download, HardDrive, Trash2, Upload } from 'lucide-react';
import {
  deletePreset,
  exportLocalWorkspaceBackup,
  importLocalWorkspaceBackup,
  savedPresets,
  type SavedPreset,
} from '@/lib/tool-state';
import { TOOL_MAP } from '@/lib/image-tools';

export function PresetsClient() {
  const [list, setList] = useState<SavedPreset[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const sync = () => setList(savedPresets());

  useEffect(() => {
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('ajn-buzz-local-state', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('ajn-buzz-local-state', sync);
    };
  }, []);

  const handleExport = () => {
    const data = exportLocalWorkspaceBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ajn-buzz-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setError('');
    setNotice('Exported favorites, recent tools, and saved presets as JSON.');
  };

  const handleImport = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const summary = importLocalWorkspaceBackup(text);
      if (!summary.ok) {
        setNotice('');
        setError('That file is not a valid AJN BUZZ IMAGE backup JSON.');
        return;
      }
      sync();
      setError('');
      setNotice(
        `Restored ${summary.presetsCount} preset${summary.presetsCount === 1 ? '' : 's'} and ${summary.favoritesCount} favorite${summary.favoritesCount === 1 ? '' : 's'}.`
      );
    } catch {
      setNotice('');
      setError('Could not read that backup JSON file.');
    }
  };

  return (
    <div className="presets-workspace">
      <div className="backup-banner">
        <div className="backup-banner-copy">
          <div className="backup-banner-title">
            <HardDrive size={18} />
            <strong>Browser-local storage &amp; cross-device backup</strong>
          </div>
          <p>
            Favorites, recent tools, and presets are stored privately inside this browser. Clearing site data
            removes them — export a small JSON backup anytime to restore on another device or browser.
          </p>
        </div>
        <div className="backup-banner-actions">
          <button type="button" className="btn compact" onClick={handleExport}>
            <Download size={15} /> Export Backup JSON
          </button>
          <button
            type="button"
            className="btn compact"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} /> Import Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              void handleImport(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {notice ? (
        <div className="backup-feedback success" role="status">
          <Check size={15} /> {notice}
        </div>
      ) : null}
      {error ? (
        <div className="backup-feedback error" role="alert">
          {error}
        </div>
      ) : null}

      {!list.length ? (
        <div className="empty-state ajn-v4-card ajn-card-blue">
          <h3>No saved presets yet</h3>
          <p>
            Open any of the 30 image tools, dial in your preferred width, DPI, or KB target, and choose
            &ldquo;Save settings as preset&rdquo;.
          </p>
          <Link className="btn primary compact" href="/tools">
            Browse 30 tools
          </Link>
        </div>
      ) : (
        <div className="preset-list">
          {list.map((item) => {
            const tool = TOOL_MAP.get(item.tool);
            return (
              <div className="preset-card" key={item.id}>
                <div>
                  <span>{tool?.name || item.tool}</span>
                  <h3>{item.name}</h3>
                  <p>Saved {new Date(item.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="preset-card-actions">
                  <Link className="btn primary compact" href={`/${item.tool}?preset=${encodeURIComponent(item.id)}`}>
                    Open tool
                  </Link>
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => {
                      deletePreset(item.id);
                      sync();
                    }}
                    aria-label={`Delete preset ${item.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
