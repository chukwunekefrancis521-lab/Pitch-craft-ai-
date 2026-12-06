import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  Laptop,
  Monitor,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  alwaysShow?: boolean;
  variant?: 'header' | 'hero';
}

type GuideTab = 'windows' | 'macos' | 'mobile';

function downloadBlobFile(filename: string, contents: string, mimeType: string) {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  alwaysShow = true,
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, detectedOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [activeTab, setActiveTab] = useState<GuideTab>('windows');

  useEffect(() => {
    if (detectedOS === 'macos') {
      setActiveTab('macos');
    } else if (detectedOS === 'ios' || detectedOS === 'android') {
      setActiveTab('mobile');
    } else {
      setActiveTab('windows');
    }
  }, [detectedOS]);

  if (isInstalled) {
    return null;
  }

  if (!alwaysShow && !isInstallable && detectedOS !== 'ios') {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const buttonLabel = (() => {
    if (variant === 'hero') {
      if (detectedOS === 'windows') return 'Download for Windows';
      if (detectedOS === 'macos') return 'Download for macOS';
      return 'Install App (Windows & macOS)';
    }
    if (detectedOS === 'windows') return 'Install for Windows';
    if (detectedOS === 'macos') return 'Install for macOS';
    if (detectedOS === 'ios') return 'Install on iOS';
    return 'Install App';
  })();

  const handleDownloadWindowsShortcut = () => {
    const targetUrl = window.location.origin;
    const content = `[InternetShortcut]\r\nURL=${targetUrl}\r\n`;
    downloadBlobFile('PitchCraft-AI.url', content, 'application/internet-shortcut');
  };

  const handleDownloadMacShortcut = () => {
    const targetUrl = window.location.origin;
    const escapedUrl = targetUrl
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const content = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>URL</key>
  <string>${escapedUrl}</string>
</dict>
</plist>
`;
    downloadBlobFile('PitchCraft-AI.webloc', content, 'application/x-apple-as-webloc');
  };

  const triggerClassName =
    variant === 'hero'
      ? 'inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : `inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'w-full px-3 py-2 text-xs' : 'px-3 py-2 text-xs'
        }`;

  return (
    <>
      <button type="button" onClick={() => void handleAction()} className={triggerClassName}>
        <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Install PitchCraft AI on Windows, macOS, and Mobile"
        >
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 space-y-5 relative my-8 text-left">
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Close install modal"
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1 pr-6">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Install PitchCraft AI on Desktop &amp; Mobile
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Run PitchCraft AI in its own dedicated app window on Windows, macOS, Android, or
                iPhone.
              </p>
            </div>

            {isInIframe && (
              <div className="p-3.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-900 dark:text-indigo-200">
                <span>
                  Open PitchCraft AI in its own browser tab to enable 1-click desktop app
                  installation.
                </span>
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-md whitespace-nowrap shrink-0"
                >
                  Open App Tab
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            <div
              className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
              role="tablist"
              aria-label="Operating system"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'windows'}
                onClick={() => setActiveTab('windows')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'windows'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Windows
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'macos'}
                onClick={() => setActiveTab('macos')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'macos'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
                macOS
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mobile'}
                onClick={() => setActiveTab('mobile')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'mobile'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                iOS / Android
              </button>
            </div>

            {activeTab === 'windows' && (
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Install as a Windows Desktop App (Chrome / Edge)
                  </p>
                  <ol className="space-y-1.5">
                    <li>
                      1. Click the <span className="font-semibold">Install PitchCraft AI</span> icon
                      on the right side of your browser address bar (or open{' '}
                      <span className="font-semibold">Menu → Apps → Install PitchCraft AI</span>).
                    </li>
                    <li>
                      2. Click <span className="font-semibold">Install</span> to pin PitchCraft AI to
                      your Windows Start Menu and Taskbar.
                    </li>
                  </ol>
                </div>

                {isInstallable ? (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="w-full h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Install Now for Windows
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDownloadWindowsShortcut}
                    className="w-full h-10 px-4 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-xs font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download Windows Desktop Shortcut (.url)
                  </button>
                )}
              </div>
            )}

            {activeTab === 'macos' && (
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Install as a macOS Desktop App (Safari, Chrome, or Edge)
                  </p>
                  <ol className="space-y-1.5">
                    <li>
                      <span className="font-semibold">Safari (macOS Sonoma+):</span> Click{' '}
                      <span className="font-semibold">File → Add to Dock…</span> in the top macOS
                      menu bar, then click <span className="font-semibold">Add</span>.
                    </li>
                    <li>
                      <span className="font-semibold">Chrome / Edge:</span> Click the{' '}
                      <span className="font-semibold">Install</span> icon in the address bar (or{' '}
                      <span className="font-semibold">Menu → Cast, save, and share → Install
                      page as app</span>).
                    </li>
                  </ol>
                </div>

                {isInstallable ? (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="w-full h-10 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Install Now for macOS
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDownloadMacShortcut}
                    className="w-full h-10 px-4 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-xs font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download macOS App Shortcut (.webloc)
                  </button>
                )}
              </div>
            )}

            {activeTab === 'mobile' && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white mb-1">
                    iPhone / iPad (Safari)
                  </p>
                  <p>
                    1. Tap the <span className="font-semibold">Share</span> button in Safari&apos;s
                    toolbar.
                    <br />
                    2. Scroll down and tap{' '}
                    <span className="font-semibold">Add to Home Screen</span>.
                  </p>
                </div>
                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800">
                  <p className="font-semibold text-slate-900 dark:text-white mb-1">
                    Android (Chrome)
                  </p>
                  <p>
                    1. Tap the <span className="font-semibold">⋮ Menu</span> in Chrome.
                    <br />
                    2. Tap <span className="font-semibold">Install app</span> or{' '}
                    <span className="font-semibold">Add to Home screen</span>.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-md no-print"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached views available</span>
    </div>
  );
};
