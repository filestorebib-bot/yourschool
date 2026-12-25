import { useState } from 'react';
import { Image as ImageIcon, Upload, X } from 'lucide-react';
import {
  compressImageFile,
  describeImageSource,
  isDataImageUrl,
  resolvePhotoSrc,
} from '../lib/imageHelpers';

interface PhotoInputFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onError: (msg: string) => void;
  onUploaded?: (sizeKb: number) => void;
  placeholder?: string;
  aspectClass?: string;
  maxDimension?: number;
  targetMaxChars?: number;
  presets?: ReadonlyArray<{ label: string; url: string; caption?: string }>;
  onSelectPreset?: (preset: { label: string; url: string; caption?: string }) => void;
  optionalNote?: string;
  disabled?: boolean;
  previewObjectPosition?: string;
}

export function PhotoInputField({
  id,
  label,
  value,
  onChange,
  onError,
  onUploaded,
  placeholder = 'owner/repo/main/photo.jpg',
  aspectClass = 'aspect-[16/9]',
  maxDimension = 1280,
  targetMaxChars = 340000,
  presets,
  onSelectPreset,
  optionalNote,
  disabled = false,
  previewObjectPosition = 'object-center',
}: PhotoInputFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { dataUrl, sizeKb } = await compressImageFile(file, {
        maxDimension,
        targetMaxChars,
      });
      onChange(dataUrl);
      setPreviewBroken(false);
      onUploaded?.(sizeKb);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not process image file.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold text-slate-800">
          {label}
        </label>
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap shrink-0">
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Processing...' : 'Upload Photo'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            disabled={uploading || disabled}
            className="sr-only"
          />
        </label>
      </div>

      {isDataImageUrl(value) ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2">
          <span className="text-xs font-medium text-emerald-900 truncate">
            {describeImageSource(value)}
          </span>
          <button
            type="button"
            onClick={() => {
              onChange('');
              setPreviewBroken(false);
            }}
            className="text-xs font-medium text-emerald-800 hover:text-rose-600 flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      ) : (
        <>
          <input
            id={id}
            type="text"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setPreviewBroken(false);
            }}
            maxLength={2048}
            placeholder={placeholder}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {optionalNote ? `${optionalNote} ` : ''}
            Enter a GitHub path without <code className="font-mono text-slate-700">https://</code> (e.g.{' '}
            <code className="font-mono text-slate-700">user/repo/main/photo.jpg</code>), or upload directly.
          </p>
        </>
      )}

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                onChange(preset.url);
                setPreviewBroken(false);
                onSelectPreset?.(preset);
              }}
              className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <div
        className={`w-full max-w-sm ${aspectClass} rounded-md border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center`}
      >
        {value.trim() && !previewBroken ? (
          <img
            src={resolvePhotoSrc(value)}
            alt="Preview"
            referrerPolicy="no-referrer"
            onError={() => setPreviewBroken(true)}
            className={`w-full h-full object-cover ${previewObjectPosition}`}
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-slate-400 text-xs px-4 text-center">
            <ImageIcon className="w-5 h-5" />
            <span>
              {previewBroken
                ? 'Could not load preview from this path'
                : 'Image preview'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
