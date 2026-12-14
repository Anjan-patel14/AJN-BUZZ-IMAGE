'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Heart, Search, X } from 'lucide-react';
import { IMAGE_TOOLS, TOOL_CATEGORIES, type ToolCategory, type ToolId } from '@/lib/image-tools';
import { favoriteTools, recentTools, toggleFavorite } from '@/lib/tool-state';
import { ToolIcon } from './ToolIcon';

function tone(category: ToolCategory) {
  if (category === 'Edit') return { card: 'ajn-card-green', icon: 'ajn-icon-green' };
  if (category === 'Convert') return { card: 'ajn-card-red', icon: 'ajn-icon-red' };
  if (category === 'Signature') return { card: 'ajn-card-purple', icon: 'ajn-icon-purple' };
  if (category === 'Photo Size') return { card: 'ajn-card-amber', icon: 'ajn-icon-amber' };
  return { card: 'ajn-card-blue', icon: 'ajn-icon-blue' };
}

interface QuickIntent {
  id: string;
  label: string;
  hint: string;
  toolIds: ToolId[];
}

const QUICK_INTENTS: QuickIntent[] = [
  {
    id: 'popular',
    label: 'Most Used (8)',
    hint: 'Top tools for everyday photo, form & web tasks',
    toolIds: [
      'compress-to-kb',
      'compress',
      'resize',
      'passport-photo-maker',
      'signature-maker',
      'crop',
      'photo-size-converter',
      'convert',
    ],
  },
  {
    id: 'forms',
    label: 'Exam & Gov Forms',
    hint: 'Exact KB limits, 35×45 mm photos & crisp signatures',
    toolIds: [
      'compress-to-kb',
      'passport-photo-maker',
      'id-photo-maker',
      'photo-35x45',
      'signature-maker',
      'signature-size-reducer',
      'signature-background-remover',
      'dpi-changer',
    ],
  },
  {
    id: 'web',
    label: 'Web & Social',
    hint: 'Fast WebP/JPG compression, ratios & clean edits',
    toolIds: [
      'compress',
      'resize',
      'aspect-ratio-crop',
      'convert',
      'jpg-to-png',
      'photo-editor',
      'text-on-image',
      'remove-metadata',
    ],
  },
];

export function ToolCatalog({
  mode = 'all',
  showToolbar = true,
}: {
  mode?: 'all' | 'favorites' | 'recent';
  showToolbar?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ToolCategory>('All');
  const [intent, setIntent] = useState<string>('all');
  const [favorites, setFavorites] = useState<ToolId[]>([]);
  const [recent, setRecent] = useState<ToolId[]>([]);

  useEffect(() => {
    const sync = () => {
      setFavorites(favoriteTools());
      setRecent(recentTools());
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
    if (!showToolbar) return;
    const params = new URLSearchParams(window.location.search);
    const c = (params.get('category') || 'All') as 'All' | ToolCategory;
    if (TOOL_CATEGORIES.includes(c)) setCategory(c);
    const q = params.get('q');
    if (q) setQuery(q.slice(0, 120));
  }, [showToolbar]);

  const activeIntent = useMemo(() => QUICK_INTENTS.find((item) => item.id === intent) || null, [intent]);

  const tools = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const queryTokens = normalized ? normalized.split(/\s+/).filter(Boolean) : [];

    return IMAGE_TOOLS.filter((tool) => {
      if (mode === 'favorites' && !favorites.includes(tool.id)) return false;
      if (mode === 'recent' && !recent.includes(tool.id)) return false;
      if (activeIntent && !activeIntent.toolIds.includes(tool.id)) return false;
      if (category !== 'All' && tool.category !== category) return false;
      if (queryTokens.length === 0) return true;

      const searchableText =
        `${tool.id} ${tool.name} ${tool.shortName} ${tool.category} ${tool.summary} ${tool.description} ${tool.formats} ${tool.seoKeywords.join(' ')}`.toLowerCase();
      return queryTokens.every((token) => searchableText.includes(token));
    }).sort((a, b) => (mode === 'recent' ? recent.indexOf(a.id) - recent.indexOf(b.id) : 0));
  }, [query, category, activeIntent, favorites, recent, mode]);

  const isFiltering = query.trim().length > 0 || category !== 'All' || intent !== 'all';

  return (
    <>
      {showToolbar ? (
        <div className="catalog-surface ajn-glass-card">
          <div className="catalog-toolbar">
            <label className="searchbox">
              <Search size={17} className="searchbox-icon" />
              <input
                id="home-tool-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by task or size (e.g. 50kb, passport, 35x45, signature, webp, crop)..."
                aria-label="Filter image tools by name or task"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="searchbox-clear"
                  aria-label="Clear search"
                  title="Clear search"
                >
                  <X size={15} />
                </button>
              ) : null}
            </label>
            <div className="category-tabs" aria-label="Tool categories">
              {TOOL_CATEGORIES.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={category === item ? 'active' : ''}
                  onClick={() => {
                    setCategory(item);
                    if (item !== 'All') setIntent('all');
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {mode === 'all' ? (
            <div className="catalog-intent-row" role="group" aria-label="Filter by goal">
              <span className="catalog-intent-label">Quick views:</span>
              <button
                type="button"
                className={`intent-btn ${intent === 'all' && category === 'All' ? 'active' : ''}`}
                onClick={() => {
                  setIntent('all');
                  setCategory('All');
                }}
              >
                All 30 Tools
              </button>
              {QUICK_INTENTS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={`intent-btn ${intent === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setIntent(item.id);
                    setCategory('All');
                  }}
                  title={item.hint}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}

          {isFiltering ? (
            <div className="catalog-filter-status">
              <span>
                Showing <strong>{tools.length}</strong> of 30 tools
                {activeIntent ? <> · {activeIntent.hint}</> : null}
                {query.trim() ? <> · matching &ldquo;{query.trim()}&rdquo;</> : null}
                {category !== 'All' ? <> · in {category}</> : null}
              </span>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                  setIntent('all');
                }}
                className="catalog-reset-btn"
              >
                Reset filters
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <h2 className="sr-only">All 30 Image Tools</h2>
      {tools.length ? (
        <div className="tool-grid">
          {tools.map((tool) => {
            const t = tone(tool.category);
            const fav = favorites.includes(tool.id);
            return (
              <article className={`tool-card ajn-tool-card-pro ${t.card}`} key={tool.id}>
                <button
                  type="button"
                  className={`favorite-button ${fav ? 'active' : ''}`}
                  aria-label={fav ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
                  onClick={() => toggleFavorite(tool.id)}
                >
                  <Heart size={15} fill={fav ? 'currentColor' : 'none'} />
                </button>
                <Link href={`/${tool.id}`} className="tool-card-link" prefetch={false}>
                  <div className="tool-card-top">
                    <div className={`tool-icon ${t.icon}`}>
                      <ToolIcon name={tool.icon} />
                    </div>
                  </div>
                  <div className="tool-card-meta-clean">
                    <span>{tool.category}</span>
                    {tool.badge ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <strong className="tool-card-accent">{tool.badge}</strong>
                      </>
                    ) : null}
                  </div>
                  <h3>{tool.name}</h3>
                  <p>{tool.summary}</p>
                  <div className="tool-card-details">
                    <span>{tool.formats}</span>
                    <span className="tool-card-open">
                      Open <ArrowUpRight size={13} />
                    </span>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state ajn-v4-card ajn-card-blue">
          <Search size={28} />
          <h3>
            {mode === 'favorites'
              ? 'No favorites saved yet'
              : mode === 'recent'
              ? 'No recent tools yet'
              : 'No matching tools found'}
          </h3>
          <p>
            {mode === 'favorites'
              ? 'Tap the heart button on any tool card to pin it here for one-click access.'
              : mode === 'recent'
              ? 'Open any tool to build your local browser history automatically.'
              : `No tools matched "${query}". Try searching for compress, 100kb, passport, 35x45, signature, crop, or dpi.`}
          </p>
          {isFiltering ? (
            <button
              type="button"
              className="btn primary compact"
              onClick={() => {
                setQuery('');
                setCategory('All');
                setIntent('all');
              }}
            >
              Show all 30 tools
            </button>
          ) : null}
        </div>
      )}
    </>
  );
}
