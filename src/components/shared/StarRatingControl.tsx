import React from 'react';
import { Star } from 'lucide-react';
import { computeJournalStarSummary } from '../../domain/rules';
import type { JournalReview } from '../../domain/types';

export const StarRatingDisplay: React.FC<{
  rating: number;
  size?: 'sm' | 'md';
}> = ({ rating, size = 'sm' }) => {
  const iconCls = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <span
      className="inline-flex items-center gap-0.5 text-amber-500"
      aria-label={`${rating} dari 5 bintang`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${iconCls} ${
            n <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
          }`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
};

export const StarRatingPicker: React.FC<{
  value: number;
  onChange: (rating: number) => void;
  label?: string;
}> = ({ value, onChange, label = 'Beri Tanda Bintang Monitoring' }) => {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-semibold text-slate-700">{label}:</span>
      <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${n} bintang`}
            aria-pressed={value === n}
            className={`p-1 rounded transition-colors ${
              n <= value
                ? 'text-amber-500 hover:text-amber-600'
                : 'text-slate-300 hover:text-amber-400'
            }`}
          >
            <Star
              className={`w-4 h-4 ${n <= value ? 'fill-amber-400' : ''}`}
              aria-hidden="true"
            />
          </button>
        ))}
        <span className="text-xs font-mono font-semibold text-slate-700 ml-1">
          {value}/5
        </span>
      </div>
    </div>
  );
};

export const JournalStarSummaryStrip: React.FC<{
  reviews: JournalReview[];
}> = ({ reviews }) => {
  const summary = computeJournalStarSummary(reviews);
  if (summary.adminStar === null && summary.teacherStar === null) {
    return null;
  }

  return (
    <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-2 text-xs space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-slate-900">
          Monitoring Bintang Pembimbing
        </span>
        {summary.avgStar !== null && (
          <span className="font-mono font-bold text-amber-800">
            Rata-rata: {summary.avgStar} ★
          </span>
        )}
      </div>
      {summary.adminStar !== null && (
        <div className="flex flex-wrap items-center gap-2 text-slate-700">
          <span className="font-semibold text-slate-800">Admin Industri:</span>
          <StarRatingDisplay rating={summary.adminStar} />
          {summary.adminNote && (
            <span className="text-slate-600">— {summary.adminNote}</span>
          )}
        </div>
      )}
      {summary.teacherStar !== null && (
        <div className="flex flex-wrap items-center gap-2 text-slate-700">
          <span className="font-semibold text-slate-800">Guru Pembimbing:</span>
          <StarRatingDisplay rating={summary.teacherStar} />
          {summary.teacherNote && (
            <span className="text-slate-600">— {summary.teacherNote}</span>
          )}
        </div>
      )}
    </div>
  );
};
