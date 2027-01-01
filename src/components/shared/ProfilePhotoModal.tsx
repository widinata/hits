import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  KeyRound,
  Link2,
  Save,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import {
  evaluatePasswordStrength,
  hasAnySocialLink,
  validateAvatarImageUrl,
} from '../../domain/rules';
import type { RoleCode } from '../../domain/types';
import { Modal } from './Modal';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { ToastBanner, type FeedbackBanner } from './ToastBanner';
import { UserAvatar } from './UserAvatar';

const ROLE_LABELS: Record<RoleCode, string> = {
  siswa: 'Siswa Praktik',
  admin_industri: 'Admin Tempat Praktik',
  guru: 'Guru Pembimbing',
  super_admin: 'Super Admin',
};

export type ProfileModalTab = 'avatar' | 'social' | 'password';

async function cropAndCompressImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Gunakan file gambar berformat JPG, PNG, atau WebP.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Ukuran file foto maksimal 8 MB sebelum dikompresi.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File gambar tidak dapat dimuat.'));
    el.src = dataUrl;
  });

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Peramban tidak mendukung pemrosesan gambar.');
  }

  const minSide = Math.min(img.width, img.height);
  const sx = Math.floor((img.width - minSide) / 2);
  const sy = Math.floor((img.height - minSide) / 2);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

  return canvas.toDataURL('image/jpeg', 0.85);
}

export const ProfilePhotoModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initialTab?: ProfileModalTab;
}> = ({ open, onClose, initialTab = 'avatar' }) => {
  const {
    currentUser,
    isSimulatingRole,
    updateProfileAvatar,
    updateUserSocialLinks,
    changeOwnPassword,
  } = useAppStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<ProfileModalTab>(initialTab);
  const [draftAvatar, setDraftAvatar] = useState<string>('');
  const [urlInput, setUrlInput] = useState<string>('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [otherSocialUrl, setOtherSocialUrl] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  useEffect(() => {
    if (open && currentUser) {
      const current = currentUser.avatarUrl ?? '';
      setDraftAvatar(current);
      setUrlInput(current.startsWith('https://') ? current : '');
      setInstagramUrl(currentUser.instagramUrl ?? '');
      setTiktokUrl(currentUser.tiktokUrl ?? '');
      setLinkedinUrl(currentUser.linkedinUrl ?? '');
      setOtherSocialUrl(currentUser.otherSocialUrl ?? '');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback(null);
      setTab(initialTab);
    }
  }, [open, currentUser, initialTab]);

  if (!currentUser) return null;

  const missingAvatar = !currentUser.avatarUrl?.trim();
  const missingSocial = !hasAnySocialLink(currentUser);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);
    try {
      const compressed = await cropAndCompressImage(file);
      const check = validateAvatarImageUrl(compressed);
      if (!check.valid) {
        setFeedback({
          ok: false,
          message: check.error || 'Foto tidak valid.',
        });
        return;
      }
      setDraftAvatar(compressed);
      setUrlInput('');
    } catch (err: any) {
      setFeedback({
        ok: false,
        message: err?.message || 'Gagal memproses file foto.',
      });
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setDraftAvatar('');
      return;
    }
    const check = validateAvatarImageUrl(trimmed);
    if (!check.valid) {
      setFeedback({
        ok: false,
        message: check.error || 'Tautan gambar wajib HTTPS.',
      });
      return;
    }
    setFeedback(null);
    setDraftAvatar(check.normalized ?? '');
  };

  const handleSaveAvatar = async () => {
    setSaving(true);
    setFeedback(null);
    const res = await updateProfileAvatar(draftAvatar.trim() || null);
    setSaving(false);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      window.setTimeout(() => {
        onClose();
      }, 450);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    setFeedback(null);
    const res = await updateProfileAvatar(null);
    setSaving(false);
    if (res.ok) {
      setDraftAvatar('');
      setUrlInput('');
    }
    setFeedback({ ok: res.ok, message: res.message });
  };

  const handleSaveSocial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await updateUserSocialLinks({
      instagramUrl: instagramUrl.trim() || null,
      tiktokUrl: tiktokUrl.trim() || null,
      linkedinUrl: linkedinUrl.trim() || null,
      otherSocialUrl: otherSocialUrl.trim() || null,
    });
    setSaving(false);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      window.setTimeout(() => {
        onClose();
      }, 450);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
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
    setFeedback(null);
    const res = await changeOwnPassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setSaving(false);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      window.setTimeout(() => {
        onClose();
      }, 650);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pengaturan Profil, Media Sosial & Kata Sandi"
      subtitle="Kelola foto profil, tautan media sosial (Instagram, TikTok, LinkedIn, lainnya), dan kata sandi akun SimaPraktik HITS Anda."
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setTab('avatar');
              setFeedback(null);
            }}
            className={`relative flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === 'avatar'
                ? 'bg-white text-[#112238] shadow-xs'
                : 'text-slate-600 hover:text-[#112238]'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
            <span>Foto Profil</span>
            {missingAvatar && (
              <span
                title="Foto profil belum diisi"
                className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                aria-hidden="true"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('social');
              setFeedback(null);
            }}
            className={`relative flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === 'social'
                ? 'bg-white text-[#112238] shadow-xs'
                : 'text-slate-600 hover:text-[#112238]'
            }`}
          >
            <Share2 className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
            <span>Media Sosial</span>
            {missingSocial && (
              <span
                title="Disarankan mengisi tautan media sosial"
                className="w-2 h-2 rounded-full bg-sky-500 shrink-0"
                aria-hidden="true"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('password');
              setFeedback(null);
            }}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === 'password'
                ? 'bg-white text-[#112238] shadow-xs'
                : 'text-slate-600 hover:text-[#112238]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
            <span>Kata Sandi</span>
          </button>
        </div>

        <ToastBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

        <div className="flex items-center gap-4 p-4 rounded-xl bg-[#FAF8F4] border border-[#E7E0D3]">
          <UserAvatar
            name={currentUser.name}
            avatarUrl={draftAvatar || null}
            size="xl"
          />
          <div className="min-w-0">
            <div className="text-base font-bold text-[#142033] truncate">
              {currentUser.name}
            </div>
            <div className="text-xs font-medium text-[#8A5D12] mt-0.5">
              {ROLE_LABELS[currentUser.role]} · {currentUser.identityNumber}
            </div>
            <div className="text-xs text-slate-600 truncate mt-0.5">
              {currentUser.email}
            </div>
          </div>
        </div>

        {tab === 'avatar' ? (
          <>
            {missingAvatar && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-bold">Foto profil wajib dilengkapi.</span>{' '}
                  {currentUser.role === 'siswa'
                    ? 'Akses Lihat Jurnal serta Pratinjau/Unduh CV akan diblokir hingga foto profil dan seluruh identitas wajib terisi.'
                    : 'Unggah foto profil agar identitas Guru / Admin tampil profesional dan mudah dikenali.'}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                  aria-label="Pilih file foto profil"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg transition-colors min-h-[40px] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Unggah Foto (JPG / PNG / WebP)
                </button>
                {(draftAvatar || currentUser.avatarUrl) && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleRemove()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-red-700 border border-red-200 bg-white hover:bg-red-50 rounded-lg transition-colors min-h-[40px] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Hapus Foto
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-600">
                Foto dari perangkat otomatis dipotong persegi (256×256 px) dan dikompresi agar ringan.
              </p>
            </div>

            <div className="pt-3 border-t border-[#E7E0D3] space-y-2">
              <label
                htmlFor="avatar-https-url"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <Link2 className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
                Atau Gunakan Tautan Foto HTTPS
              </label>
              <div className="flex gap-2">
                <input
                  id="avatar-https-url"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://contoh.com/foto-profil.jpg"
                  className="flex-1 px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C]"
                />
                <button
                  type="button"
                  onClick={handleApplyUrl}
                  className="px-3 py-2 text-xs font-semibold text-[#112238] border border-[#D8CEBC] bg-[#FAF8F4] hover:bg-[#F2EDE2] rounded-lg shrink-0 cursor-pointer"
                >
                  Pratinjau
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E7E0D3]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 min-h-[40px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAvatar()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg min-h-[40px] disabled:opacity-60 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                {saving ? 'Menyimpan...' : 'Simpan Foto Profil'}
              </button>
            </div>
          </>
        ) : tab === 'social' ? (
          <form onSubmit={handleSaveSocial} className="space-y-4">
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950">
              <strong className="font-bold">Disarankan (Opsional):</strong> Lengkapi tautan media
              sosial profesional Anda (Instagram, TikTok, LinkedIn, atau portofolio lainnya) untuk
              memperkuat personal branding dan memudahkan komunikasi antara Siswa, Guru, dan Mitra
              Industri.
            </div>

            <div>
              <label
                htmlFor="profile-social-ig"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Link Instagram
              </label>
              <input
                id="profile-social-ig"
                type="url"
                disabled={saving}
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://instagram.com/username"
                className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-social-tiktok"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Link TikTok
              </label>
              <input
                id="profile-social-tiktok"
                type="url"
                disabled={saving}
                value={tiktokUrl}
                onChange={(e) => setTiktokUrl(e.target.value)}
                placeholder="https://tiktok.com/@username"
                className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-social-linkedin"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Link LinkedIn
              </label>
              <input
                id="profile-social-linkedin"
                type="url"
                disabled={saving}
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-social-other"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Link Media Sosial / Portofolio Lainnya
              </label>
              <input
                id="profile-social-other"
                type="url"
                disabled={saving}
                value={otherSocialUrl}
                onChange={(e) => setOtherSocialUrl(e.target.value)}
                placeholder="https://contoh.com/profil-atau-portofolio"
                className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-100"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Gunakan tautan lengkap diawali <span className="font-mono">https://</span> (kosongkan jika belum ingin mengisi).
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E7E0D3]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 min-h-[40px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg min-h-[40px] disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                {saving ? 'Menyimpan...' : 'Simpan Link Media Sosial'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4">
            {isSimulatingRole && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Keluar dari mode uji coba terlebih dahulu untuk mengubah kata sandi akun Super Admin Anda.
              </div>
            )}
            <div>
              <label
                htmlFor="pw-current"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kata Sandi Saat Ini
              </label>
              <input
                id="pw-current"
                type="password"
                required
                disabled={saving || isSimulatingRole}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan kata sandi saat ini"
                className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="pw-new"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kata Sandi Baru (Min. 8 karakter, huruf besar, kecil &amp; angka)
              </label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={8}
                disabled={saving || isSimulatingRole}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Contoh: Hits2026!"
                className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-100"
              />
              <PasswordStrengthMeter password={newPassword} />
            </div>
            <div>
              <label
                htmlFor="pw-confirm"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Konfirmasi Kata Sandi Baru
              </label>
              <input
                id="pw-confirm"
                type="password"
                required
                minLength={8}
                disabled={saving || isSimulatingRole}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="w-full px-3 py-2 text-xs border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B6862C] disabled:bg-slate-100"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E7E0D3]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 min-h-[40px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || isSimulatingRole}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg min-h-[40px] disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                {saving ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
