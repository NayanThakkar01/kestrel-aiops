import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react';
import {
  ADAPTION_ENDPOINT,
  ADAPTION_MODEL,
  getStoredApiKey,
  resolveAdaptionApiKey,
} from '../services/adaptionTriage';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveKey: (key: string) => void;
  onClearKey: () => void;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  isOpen,
  onClose,
  onSaveKey,
  onClearKey,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [showKey, setShowKey] = useState(false);

  const resolved = resolveAdaptionApiKey();

  useEffect(() => {
    if (isOpen) {
      setInputValue(getStoredApiKey());
      setShowKey(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(inputValue.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-md border border-[#27272A] bg-[#111113] text-[#FAFAFA] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#27272A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#A1A1AA]" aria-hidden="true" />
            <h2 id="api-key-modal-title" className="text-[13px] font-semibold">
              Adaption API Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#71717A] hover:text-[#FAFAFA] transition-colors cursor-pointer"
            aria-label="Close API key modal"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 rounded border border-[#27272A] bg-[#09090B] space-y-1.5 text-[11.5px] font-mono">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1AA]">Runtime Mode</span>
              <span className={resolved.apiKey ? 'text-[#10B981]' : 'text-[#F59E0B]'}>
                {resolved.apiKey ? 'Live Adaption API' : 'Local Preview Mode'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1AA]">Target Model</span>
              <span className="text-[#FAFAFA]">{ADAPTION_MODEL}</span>
            </div>
            <div className="flex flex-col gap-0.5 pt-1 border-t border-[#27272A]">
              <span className="text-[#A1A1AA]">Endpoint</span>
              <span className="text-[#D4D4D8] break-all">{ADAPTION_ENDPOINT}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="adaption-api-key-input" className="block text-[12px] font-medium text-[#FAFAFA]">
              ADAPTION_API_KEY (saved locally in browser)
            </label>
            <div className="relative flex items-center">
              <input
                id="adaption-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Paste your Adaption bearer key..."
                autoComplete="off"
                className="w-full rounded border border-[#27272A] bg-[#09090B] pl-3 pr-9 py-2 font-mono text-[12px] text-[#FAFAFA] placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B]"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-2.5 text-[#71717A] hover:text-[#FAFAFA] cursor-pointer"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
              Stored only in your browser&apos;s <code className="font-mono text-[#D4D4D8]">localStorage</code> when
              environment variables aren&apos;t injected. Leave empty to use Local Preview Mode.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#27272A]">
            {getStoredApiKey() ? (
              <button
                type="button"
                onClick={onClearKey}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#27272A] bg-[#09090B] hover:border-[#EF4444]/50 text-[12px] font-medium text-[#EF4444] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Clear Saved Key
              </button>
            ) : (
              <span className="text-[11px] font-mono text-[#71717A]">
                Key source: {resolved.source === 'env' ? 'Env Variable' : 'Unconfigured'}
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded border border-[#27272A] bg-[#09090B] text-[12px] font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] text-[12px] font-semibold transition-colors cursor-pointer"
              >
                Save Key
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
