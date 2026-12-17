import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import {
  changeDevPasscode,
  setDevPasscode,
  verifyDevPasscode,
} from '../lib/devPasscode';

export type PasscodeModalMode = 'setup' | 'unlock' | 'change';

interface DeveloperPasscodeModalProps {
  mode: PasscodeModalMode | null;
  onClose: () => void;
  onSuccess: (mode: PasscodeModalMode) => void;
}

const MIN_PASSCODE_LEN = 4;
const MAX_PASSCODE_LEN = 32;

export const DeveloperPasscodeModal: React.FC<DeveloperPasscodeModalProps> = ({
  mode,
  onClose,
  onSuccess,
}) => {
  const [currentCode, setCurrentCode] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCurrentCode('');
    setPasscode('');
    setConfirmCode('');
    setShowCode(false);
    setError(null);
    setSubmitting(false);
  }, [mode]);

  if (!mode) return null;

  const title =
    mode === 'setup'
      ? 'Create Developer Passcode'
      : mode === 'change'
      ? 'Change Developer Passcode'
      : 'Unlock Developer Mode';

  const subtitle =
    mode === 'setup'
      ? 'Set a passcode (at least 4 characters) to protect Bulk Studio and Developer Console.'
      : mode === 'change'
      ? 'Verify your current passcode and choose a new one.'
      : 'Enter your passcode to access Bulk Studio and Developer Console.';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (mode === 'unlock') {
      if (!passcode.trim()) {
        setError('Enter your passcode.');
        return;
      }
      setSubmitting(true);
      try {
        const ok = await verifyDevPasscode(passcode);
        if (!ok) {
          setError('Incorrect passcode. Try again.');
          return;
        }
        onSuccess('unlock');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (passcode.length < MIN_PASSCODE_LEN) {
      setError(`Passcode must be at least ${MIN_PASSCODE_LEN} characters.`);
      return;
    }
    if (passcode !== confirmCode) {
      setError('Passcodes do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'setup') {
        await setDevPasscode(passcode);
        onSuccess('setup');
      } else {
        const ok = await changeDevPasscode(currentCode, passcode);
        if (!ok) {
          setError('Current passcode is incorrect.');
          return;
        }
        onSuccess('change');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#141418] p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#fe2c55]/15 border border-[#fe2c55]/30 flex items-center justify-center text-[#fe2c55] shrink-0">
              {mode === 'setup' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-display font-bold text-white">{title}</h3>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close passcode dialog"
            className="min-h-[40px] min-w-[40px] rounded-full text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {mode === 'change' && (
            <label className="block space-y-1.5">
              <span className="text-xs text-zinc-400">Current Passcode</span>
              <input
                type={showCode ? 'text' : 'password'}
                autoComplete="current-password"
                maxLength={MAX_PASSCODE_LEN}
                value={currentCode}
                onChange={(e) => setCurrentCode(e.target.value)}
                placeholder="Enter current passcode"
                className="w-full min-h-[44px] rounded-xl bg-[#09090b] border border-white/10 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
              />
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs text-zinc-400">
              {mode === 'change' ? 'New Passcode' : 'Passcode'}
            </span>
            <div className="relative">
              <input
                type={showCode ? 'text' : 'password'}
                autoFocus
                autoComplete={mode === 'unlock' ? 'current-password' : 'new-password'}
                maxLength={MAX_PASSCODE_LEN}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={mode === 'unlock' ? 'Enter passcode' : 'At least 4 characters'}
                className="w-full min-h-[44px] rounded-xl bg-[#09090b] border border-white/10 pl-3.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
              />
              <button
                type="button"
                onClick={() => setShowCode((s) => !s)}
                aria-label={showCode ? 'Hide passcode' : 'Show passcode'}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center text-zinc-400 hover:text-white"
              >
                {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          {(mode === 'setup' || mode === 'change') && (
            <label className="block space-y-1.5">
              <span className="text-xs text-zinc-400">Confirm Passcode</span>
              <input
                type={showCode ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={MAX_PASSCODE_LEN}
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                placeholder="Re-enter passcode"
                className="w-full min-h-[44px] rounded-xl bg-[#09090b] border border-white/10 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
              />
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs text-rose-400 font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[44px] rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] disabled:opacity-50 text-xs font-semibold text-white transition-colors"
            >
              {submitting
                ? 'Verifying...'
                : mode === 'setup'
                ? 'Set & Unlock'
                : mode === 'change'
                ? 'Save Passcode'
                : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
