import React, { useState } from "react";
import { X, Upload, UploadCloud, FileJson, AlertCircle } from "lucide-react";

interface ImportHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFileSelected: (file: File) => void;
  onJsonTextSubmit: (jsonText: string) => boolean;
}

export const ImportHistoryModal: React.FC<ImportHistoryModalProps> = ({
  isOpen,
  onClose,
  onFileSelected,
  onJsonTextSubmit,
}) => {
  const [pastedJson, setPastedJson] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLocalError(null);
      onFileSelected(file);
      onClose();
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setLocalError(null);
      onFileSelected(file);
      onClose();
    }
  };

  const handlePasteSubmit = () => {
    if (!pastedJson.trim()) {
      setLocalError("Please paste valid JSON history or benchmark data.");
      return;
    }
    const ok = onJsonTextSubmit(pastedJson);
    if (ok) {
      setLocalError(null);
      setPastedJson("");
      onClose();
    } else {
      setLocalError("Invalid JSON format. Expected exported history sessions or model results.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      data-testid="import-history-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#111622] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <FileJson className="w-4 h-4" />
            </div>
            <div>
              <h3 id="import-modal-title" className="text-sm font-bold text-gray-900 dark:text-white">
                Import History & Benchmark Config
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Upload a `.json` export file or paste JSON directly
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="close-import-modal-btn"
            aria-label="Close import dialog"
            className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Native label triggers file picker reliably inside iframes */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-5 text-center transition-all ${
              isDragging
                ? "border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/50"
                : "border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-[#0b0f17]/60"
            }`}
          >
            <div className="flex flex-col items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <UploadCloud className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                Drag and drop your exported `.json` file here
              </p>
              <label
                htmlFor="modal-history-file-input"
                data-testid="modal-choose-file-label"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Choose JSON File</span>
              </label>
              <input
                id="modal-history-file-input"
                data-testid="modal-history-file-input"
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="sr-only"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="import-json-textarea"
              className="block text-xs font-bold text-gray-700 dark:text-gray-300"
            >
              Or paste exported JSON
            </label>
            <textarea
              id="import-json-textarea"
              data-testid="import-json-textarea"
              value={pastedJson}
              onChange={(e) => {
                setPastedJson(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder='[{"id": "hist-1", "prompt": "...", "results": [...]}]'
              className="w-full min-h-[110px] p-3 rounded-xl bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-xs font-mono text-gray-900 dark:text-gray-100 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          {localError && (
            <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{localError}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-[#161c28]/70 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handlePasteSubmit}
            data-testid="confirm-import-json-btn"
            className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            Import JSON
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImportHistoryModal;
