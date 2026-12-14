import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '../../domain/rules';

export const PasswordStrengthMeter: React.FC<{
  password: string;
}> = ({ password }) => {
  const report = evaluatePasswordStrength(password);

  const barColor =
    report.score >= 4
      ? 'bg-emerald-600'
      : report.score === 3
      ? 'bg-emerald-500'
      : report.score === 2
      ? 'bg-amber-500'
      : 'bg-red-500';

  const labelColor =
    report.score >= 3
      ? 'text-emerald-700'
      : report.score === 2
      ? 'text-amber-700'
      : 'text-red-700';

  const items = [
    { ok: report.checks.minLength, text: 'Minimal 8 karakter' },
    { ok: report.checks.hasUpper, text: 'Huruf besar (A–Z)' },
    { ok: report.checks.hasLower, text: 'Huruf kecil (a–z)' },
    { ok: report.checks.hasDigit, text: 'Angka (0–9)' },
  ];

  return (
    <div className="mt-2 p-2.5 rounded-lg bg-[#FAF8F4] border border-[#E7E0D3] space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-slate-600">Kualitas Kata Sandi</span>
        <span className={`font-semibold ${password ? labelColor : 'text-slate-500'}`}>
          {password ? report.label : 'Belum diisi'}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              password && report.score >= step ? barColor : 'bg-slate-200'
            }`}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1">
        {items.map((item) => (
          <div
            key={item.text}
            className={`flex items-center gap-1 text-[11px] ${
              item.ok ? 'text-emerald-700 font-medium' : 'text-slate-500'
            }`}
          >
            {item.ok ? (
              <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <Circle className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            <span>{item.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
