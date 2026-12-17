import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 text-[#fe2c55]" />
        <span>{compact ? 'Install App' : 'Install Mobile App'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap shrink-0"
      >
        <Smartphone className="w-4 h-4 text-[#fe2c55]" />
        <span>{compact ? 'Get App' : 'Android & iOS App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install ReelPulse on Android and iOS"
        >
          <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#141418] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Install on Android &amp; iOS</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="text-sm text-zinc-300 space-y-2 list-decimal list-inside">
                <li>Open this URL in Safari on iPhone or iPad.</li>
                <li>Tap the Share button in the Safari toolbar.</li>
                <li>Scroll down and tap Add to Home Screen for full-screen mode.</li>
              </ol>
            ) : isAndroid ? (
              <ol className="text-sm text-zinc-300 space-y-2 list-decimal list-inside">
                <li>Open this app in Chrome on Android.</li>
                <li>Tap the three-dot menu and choose Install app (installs as a standalone Android WebAPK).</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm text-zinc-300">
                <div>
                  <p className="text-xs font-semibold text-white mb-1">Android (Chrome / WebAPK)</p>
                  <p className="text-xs text-zinc-400">
                    Open in Android Chrome, tap Menu, and select Install app for standalone playback. For a signed APK binary, use the Mobile &amp; APK tab in Developer Mode.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-white mb-1">iOS (iPhone / iPad Safari)</p>
                  <p className="text-xs text-zinc-400">
                    Open in Safari, tap Share, and choose Add to Home Screen.
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#fe2c55] py-2.5 text-sm font-semibold text-white hover:bg-[#e6234a] transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
