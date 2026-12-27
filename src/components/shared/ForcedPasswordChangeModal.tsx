import React, { useState } from 'react';
import { KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { evaluatePasswordStrength } from '../../domain/rules';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { ToastBanner, type FeedbackBanner } from './ToastBanner';

export const ForcedPasswordChangeModal: React.FC<{
  onSuccess?: () => void;
}> = ({ onSuccess }) => {
  const { currentUser, isSimulatingRole, changeOwnPassword, logout } = useAppStore();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  if (
    !currentUser ||
    isSimulatingRole ||
    currentUser.role !== 'siswa' ||
    !currentUser.mustChangePassword
  ) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!currentPassword) {
      setFeedback({ ok: false, message: 'Masukkan kata sandi default saat ini terlebih dahulu.' });
      return;
    }
    if (newPassword === currentPassword) {
      setFeedback({
        ok: false,
        message: 'Kata sandi baru tidak boleh sama dengan kata sandi default saat ini.',
      });
      return;
    }
    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.valid) {
      setFeedback({
        ok: false,
        message: strength.error || 'Kata sandi baru belum memenuhi syarat keamanan.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({
        ok: false,
        message: 'Konfirmasi kata sandi baru tidak cocok.',
      });
      return;
    }

    setSaving(true);
    const res = await changeOwnPassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({ ok: false, message: res.message });
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    onSuccess?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="forced-pw-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E7E0D3] shadow-2xl overflow-hidden">
        <div className="bg-[#112238] px-6 py-5 text-white border-b-2 border-[#C99A3B]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-300/40 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-[#F2D58B]" aria-hidden="true" />
            </div>
            <div>
              <h2 id="forced-pw-title" className="text-base font-bold text-white">
                Wajib Ganti Kata Sandi Default
              </h2>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                Halo <span className="font-semibold text-[#F2D58B]">{currentUser.name}</span>,
                akun Anda masih menggunakan kata sandi default. Demi keamanan akun dan data
                praktik, silakan buat kata sandi pribadi sebelum melanjutkan.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <ToastBanner
            feedback={feedback}
            onDismiss={() => setFeedback(null)}
            variant="inline"
          />

          <div>
            <label
              htmlFor="force-pw-current"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Kata Sandi Saat Ini (Default)
            </label>
            <input
              id="force-pw-current"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan kata sandi yang dipakai saat login"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
            />
          </div>

          <div>
            <label
              htmlFor="force-pw-new"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Kata Sandi Baru (Min. 8 karakter, huruf besar, kecil &amp; angka)
            </label>
            <input
              id="force-pw-new"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Contoh: BaliPraktek2026!"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
            />
            <PasswordStrengthMeter password={newPassword} />
          </div>

          <div>
            <label
              htmlFor="force-pw-confirm"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Ulangi Kata Sandi Baru
            </label>
            <input
              id="force-pw-confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang kata sandi baru"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
            />
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-[#F2D58B]" aria-hidden="true" />
              {saving ? 'Menyimpan Kata Sandi Baru...' : 'Simpan Kata Sandi & Lanjutkan'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void logout()}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Keluar Akun
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
