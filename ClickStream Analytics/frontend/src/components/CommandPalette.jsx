import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Command,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function CommandPalette({ open, onClose, navItems = [] }) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const routeActions = navItems.map((item) => ({
      id: `route-${item.to}`,
      label: item.label,
      group: item.section || 'Navigation',
      keywords: `${item.label} ${item.keywords || ''}`.toLowerCase(),
      icon: item.icon,
      run: () => navigate(item.to),
    }));

    const themeAction = {
      id: 'action-theme',
      label: `Switch to ${theme === 'dark' ? 'Crystal Light' : 'Midnight Dark'} Theme`,
      group: 'Preferences',
      keywords: 'theme dark light appearance mode',
      icon: theme === 'dark' ? Sun : Moon,
      run: () => toggleTheme(),
    };

    const all = [...routeActions, themeAction];
    if (!q) return all;
    return all.filter((a) => a.keywords.includes(q) || a.group.toLowerCase().includes(q));
  }, [query, navItems, theme, navigate, toggleTheme]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const execute = (action) => {
    action.run();
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (actions.length ? (i + 1) % actions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (actions.length ? (i - 1 + actions.length) % actions.length : 0));
    } else if (e.key === 'Enter' && actions[activeIndex]) {
      e.preventDefault();
      execute(actions[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-slate-950/70 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="cs-dropdown-panel cs-modal-enter w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-indigo-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Navigate to pages, analytics modules, or switch theme..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {actions.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-slate-500">
              No matching pages or actions found for "{query}".
            </p>
          ) : (
            actions.map((action, idx) => {
              const Icon = action.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={action.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => execute(action)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left transition-colors ${
                    selected
                      ? 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-1.5 rounded-lg ${
                        selected
                          ? 'bg-indigo-500/20 text-indigo-500'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{action.label}</p>
                      <p className="text-[10.5px] text-slate-400 truncate">{action.group}</p>
                    </div>
                  </div>
                  {selected && <ArrowRight className="w-3.5 h-3.5 shrink-0 text-indigo-500" />}
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Command className="w-3 h-3" /> Use ↑ ↓ to select, Enter to jump
          </span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
