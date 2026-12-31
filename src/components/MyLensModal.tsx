'use client';

import { useEffect, useState } from 'react';
import { Aperture, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { LensProfile } from '@/types/forecast';
import type { LensInput } from '@/hooks/useMyLenses';
import { formatAperture } from '@/lib/lens-evaluator';

interface MyLensModalProps {
  isOpen: boolean;
  myLenses: LensProfile[];
  isUsingDefaults: boolean;
  compareWithDefaults: boolean;
  onToggleCompareWithDefaults: (value: boolean) => void;
  onClose: () => void;
  onAdd: (input: LensInput) => void;
  onUpdate: (id: string, input: LensInput) => void;
  onDelete: (id: string) => void;
  onResetToDefaults: () => void;
}

const QUICK_LENS_PRESETS: LensInput[] = [
  { name: '35mm F1.8', minF: 1.8, maxF: 16, focalLength: 35, hasIS: false },
  { name: '50mm F1.4', minF: 1.4, maxF: 16, focalLength: 50, hasIS: false },
  { name: '24-70mm F2.8 IS', minF: 2.8, maxF: 22, focalLength: 50, hasIS: true },
  { name: '70-200mm F4 IS', minF: 4.0, maxF: 22, focalLength: 135, hasIS: true },
];

interface FormState {
  name: string;
  minF: string;
  maxF: string;
  focalLength: string;
  hasIS: boolean;
}

const INITIAL_FORM: FormState = {
  name: '',
  minF: '1.8',
  maxF: '16',
  focalLength: '35',
  hasIS: false,
};

export function MyLensModal({
  isOpen,
  myLenses,
  isUsingDefaults,
  compareWithDefaults,
  onToggleCompareWithDefaults,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
  onResetToDefaults,
}: MyLensModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError(null);
  };

  const handleEdit = (lens: LensProfile) => {
    setEditingId(lens.id);
    setForm({
      name: lens.name,
      minF: String(lens.minF),
      maxF: String(lens.maxF),
      focalLength: String(lens.focalLength),
      hasIS: lens.hasIS,
    });
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const minF = Number(form.minF);
    const maxF = Number(form.maxF);
    const focalLength = Number(form.focalLength);

    if (!name) {
      setFormError('レンズ名を入力してください（例: 35mm F1.8）。');
      return;
    }
    if (!Number.isFinite(minF) || minF < 0.95 || minF > 22) {
      setFormError('開放F値は 0.95 〜 22 の範囲で入力してください。');
      return;
    }
    if (!Number.isFinite(maxF) || maxF < minF || maxF > 64) {
      setFormError('最小絞りは開放F値以上・64以下で入力してください。');
      return;
    }
    if (!Number.isFinite(focalLength) || focalLength < 8 || focalLength > 1200) {
      setFormError('焦点距離は 8 〜 1200 mm の範囲で入力してください。');
      return;
    }

    const input: LensInput = {
      name,
      minF,
      maxF,
      focalLength: Math.round(focalLength),
      hasIS: form.hasIS,
    };

    if (editingId) {
      onUpdate(editingId, input);
    } else {
      onAdd(input);
    }
    resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="マイレンズ設定"
      onClick={onClose}
    >
      <div
        className="animate-slide-up flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Aperture className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">マイレンズ設定</h2>
              <p className="text-[11px] text-slate-500">
                手持ちのレンズを登録すると予報表の上段に専用表示されます
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
            aria-label="閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-wide text-slate-700">
                登録済みレンズ（{myLenses.length}本）
              </h3>
              {!isUsingDefaults ? (
                <button
                  type="button"
                  onClick={() => {
                    onResetToDefaults();
                    resetForm();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-rose-600"
                >
                  <RotateCcw className="h-3 w-3" />
                  汎用F値のみに戻す
                </button>
              ) : null}
            </div>

            {isUsingDefaults ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <p>
                  現在マイレンズ未登録のため、デフォルト汎用F値（F1.4〜F5.6）を表示しています。
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {QUICK_LENS_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => onAdd(preset)}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-50"
                    >
                      <Plus className="h-3 w-3" />
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <ul className="space-y-2">
                  {myLenses.map((lens) => (
                    <li
                      key={lens.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                        editingId === lens.id
                          ? 'border-emerald-400 bg-emerald-50/50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {lens.name}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {lens.focalLength}mm · {formatAperture(lens.minF)}–{formatAperture(lens.maxF)} ·{' '}
                          {lens.hasIS ? 'ISあり' : 'ISなし'}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(lens)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          aria-label={`${lens.name}を編集`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(lens.id);
                            if (editingId === lens.id) resetForm();
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`${lens.name}を削除`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* P4: 汎用F値比較トグル */}
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-3.5 py-2.5">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      比較用に汎用F値（F1.4〜F5.6）も表に併記
                    </div>
                    <div className="text-[10px] text-slate-500">
                      「あと1本明るいレンズを足すか」を比較判断しやすくなります
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={compareWithDefaults}
                    onChange={(e) => onToggleCompareWithDefaults(e.target.checked)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800">
                {editingId ? 'レンズを編集' : '新しいレンズを追加'}
              </h3>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                >
                  キャンセル
                </button>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="lens-name"
                className="mb-1 block text-[11px] font-semibold text-slate-600"
              >
                レンズ名
              </label>
              <input
                id="lens-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="例: RF 35mm F1.8 MACRO IS"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label
                  htmlFor="lens-min-f"
                  className="mb-1 block text-[11px] font-semibold text-slate-600"
                >
                  開放F値
                </label>
                <input
                  id="lens-min-f"
                  type="number"
                  step="0.1"
                  min="0.95"
                  max="22"
                  value={form.minF}
                  onChange={(e) => setForm((f) => ({ ...f, minF: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="lens-max-f"
                  className="mb-1 block text-[11px] font-semibold text-slate-600"
                >
                  最小絞り
                </label>
                <input
                  id="lens-max-f"
                  type="number"
                  step="1"
                  min="1.4"
                  max="64"
                  value={form.maxF}
                  onChange={(e) => setForm((f) => ({ ...f, maxF: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="lens-focal"
                  className="mb-1 block text-[11px] font-semibold text-slate-600"
                >
                  焦点距離 (mm)
                </label>
                <input
                  id="lens-focal"
                  type="number"
                  step="1"
                  min="8"
                  max="1200"
                  value={form.focalLength}
                  onChange={(e) => setForm((f) => ({ ...f, focalLength: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5">
              <div>
                <div className="text-xs font-semibold text-slate-800">手ブレ補正 (IS / VR / IBIS)</div>
                <div className="text-[10px] text-slate-500">
                  オンにすると手ブレ限界シャッター速度を1段緩和します
                </div>
              </div>
              <input
                type="checkbox"
                checked={form.hasIS}
                onChange={(e) => setForm((f) => ({ ...f, hasIS: e.target.checked }))}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            {formError ? (
              <p className="text-xs font-medium text-rose-600" role="alert">
                {formError}
              </p>
            ) : null}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" />
              {editingId ? '変更を保存' : 'マイレンズに追加'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
