"use client";

import { useState, useRef, useEffect } from "react";
import {
  User,
  Film,
  Bell,
  Shield,
  CreditCard,
  Globe,
  Edit,
  Eye,
  EyeOff,
  Save,
  Loader2,
  MonitorPlay,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { ImageWithFallback } from "@/components/common/ImageWithFallback";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
// import axios from "axios"; // Removed axios
import { toast } from "sonner";
// import { getCookie } from "@/Service/fetchUser"; // access handled by server actions
import { updateUserProfileAPI, changePasswordAPI } from "@/Service/actionUser";

// --- Types ---
interface UserPreferences {
  favoriteGenres: string[];
  maturityRating: string;
  language: string;
  subtitleLanguage: string;
  darkMode: boolean;
  autoplay: boolean;
  autoplayPreview: boolean;
  defaultQuality: string;
  watchMode: string;
  startPage: string;
  notifications: {
    email: boolean;
    push: boolean;
    newReleases: boolean;
    recommendations: boolean;
    watchlistUpdates: boolean;
  };
}

export default function Page() {
  const [mounted, setMounted] = useState(false);
  const {
    user: userProfile,
    isLoadingUser: isLoading,
    refetchUser: refetch,
  } = useAuth();

  // Local State untuk Edit Mode Profile Info
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    bio: "",
    phone: "",
    avatar: "",
  });

  // Local State untuk Preferences (agar UI responsif instan)
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [savingPreference, setSavingPreference] = useState(false);

  // Password State
  const [password, setPassword] = useState({
    current: "",
    new: "",
    confirm: "",
  });
  const [showPassword, setShowPassword] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Constants
  const genres = [
    { id: 28, name: "Action" },
    { id: 12, name: "Adventure" },
    { id: 16, name: "Animation" },
    { id: 35, name: "Comedy" },
    { id: 80, name: "Crime" },
    { id: 99, name: "Documentary" },
    { id: 18, name: "Drama" },
    { id: 14, name: "Fantasy" },
    { id: 27, name: "Horror" },
    { id: 878, name: "Sci-Fi" },
    { id: 53, name: "Thriller" },
  ];

  // --- Initialize State when Data Loads ---
  useEffect(() => {
    setMounted(true);
    if (userProfile?.data) {
      setFormData({
        name: userProfile.data.name || "",
        bio: userProfile.data.profile?.bio || "",
        phone: userProfile.data.profile?.phone || "",
        avatar: userProfile.data.profile?.avatar || "/default-avatar.png",
      });

      // Default preferences fallback
      setPreferences({
        favoriteGenres: userProfile.data.preferences?.favoriteGenres || [],
        maturityRating:
          userProfile.data.preferences?.maturityRating || "Semua Umur",
        language: userProfile.data.preferences?.language || "Bahasa Indonesia",
        subtitleLanguage:
          userProfile.data.preferences?.subtitleLanguage || "Bahasa Indonesia",
        darkMode: userProfile.data.preferences?.darkMode ?? true,
        autoplay: userProfile.data.preferences?.autoplay ?? true,
        autoplayPreview: userProfile.data.preferences?.autoplayPreview ?? false,
        defaultQuality: userProfile.data.preferences?.defaultQuality || "Auto",
        watchMode: userProfile.data.preferences?.watchMode || "Cinema",
        startPage: userProfile.data.preferences?.startPage || "Beranda",
        notifications: {
          email: userProfile.data.preferences?.notifications?.email ?? true,
          push: userProfile.data.preferences?.notifications?.push ?? true,
          newReleases:
            userProfile.data.preferences?.notifications?.newReleases ?? true,
          recommendations:
            userProfile.data.preferences?.notifications?.recommendations ??
            true,
          watchlistUpdates:
            userProfile.data.preferences?.notifications?.watchlistUpdates ??
            true,
        },
      });
    }
  }, [userProfile]);

  // --- Handlers ---
  // Fungsi untuk mendapatkan avatar acak
  const handleRandomAvatar = () => {
    // Generate angka acak 1 - 30
    const randomNum = Math.floor(Math.random() * 30) + 1;
    const newAvatarUrl = `https://avatar.iran.liara.run/public/${randomNum}`;

    // Update local state
    setFormData((prev) => ({ ...prev, avatar: newAvatarUrl }));

    // Memberikan feedback ke user
    toast.success("Avatar acak dipilih! Jangan lupa klik Simpan.");
  };

  // 1. General Profile Update
  const handleProfileSave = async () => {
    try {
      await updateUserProfileAPI({
        name: formData.name,
        profile: {
          bio: formData.bio,
          phone: formData.phone,
          avatar: formData.avatar,
        },
      });

      toast.success("Profil berhasil disimpan!");
      setEditMode(false);
      refetch();
    } catch (error) {
      toast.error("Gagal menyimpan profil.");
      console.error(error);
    }
  };

  // 2. Real-time Preference Update (Auto-save logic)
  const updatePreference = async (newPrefs: Partial<UserPreferences>) => {
    if (!preferences) return;

    const updatedPreferences = { ...preferences, ...newPrefs };
    const previousPreferences = preferences;
    setPreferences(updatedPreferences);
    setSavingPreference(true);

    try {
      await updateUserProfileAPI({
        preferences: updatedPreferences,
      });
      toast.success("Pengaturan tersimpan.");
    } catch (error) {
      setPreferences(previousPreferences);
      toast.error("Gagal menyingkronkan pengaturan.");
    } finally {
      setSavingPreference(false);
    }
  };

  // 3. Notification Toggle
  const toggleNotification = (key: keyof UserPreferences["notifications"]) => {
    if (!preferences) return;
    const newNotifications = {
      ...preferences.notifications,
      [key]: !preferences.notifications[key],
    };
    updatePreference({ notifications: newNotifications });
  };

  // 4. Genre Toggle
  const handleGenreToggle = (genreName: string) => {
    if (!preferences) return;
    let currentGenres = [...preferences.favoriteGenres];

    if (currentGenres.includes(genreName)) {
      currentGenres = currentGenres.filter((g) => g !== genreName);
    } else {
      currentGenres.push(genreName);
    }
    updatePreference({ favoriteGenres: currentGenres });
  };

  // 5. Password Update
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.new !== password.confirm) {
      toast.error("Konfirmasi password tidak cocok!");
      return;
    }

    setIsSavingPassword(true);
    try {
      await changePasswordAPI({
        currentPassword: password.current,
        newPassword: password.new,
      });

      toast.success("Password berhasil diubah!");
      setPassword({ current: "", new: "", confirm: "" });
    } catch (error: any) {
      toast.error(error.message || "Gagal mengubah password");
    } finally {
      setIsSavingPassword(false);
    }
  };

  // 6. File Upload Simulation
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Logic upload ke server/cloudinary di sini
      // Untuk demo, kita buat fake URL
      const fakeUrl = URL.createObjectURL(file);
      setFormData({ ...formData, avatar: fakeUrl });
      toast("Jangan lupa klik Simpan untuk menerapkan foto baru.", {
        icon: "ℹ️",
      });
    }
  };

  if (!mounted || isLoading || !preferences)
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="animate-spin h-8 w-8 text-green-500" />
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl pb-6">
      <div className="mb-5 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-green-500/15 via-[#141414] to-blue-500/10 p-5 shadow-2xl sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-green-400/20 bg-green-400/10 px-3 py-1 text-xs font-medium text-green-300">
              <Sparkles size={14} /> Preferensi personal
            </p>
            <h1 className="text-2xl font-bold text-white sm:text-3xl md:text-4xl">
              Pengaturan Akun
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-gray-400 sm:text-base">
              Atur profil, keamanan, pengalaman menonton, dan rekomendasi agar SlashVerse mengikuti gaya nontonmu.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-gray-300">
            {savingPreference ? (
              <span className="inline-flex items-center gap-2 text-green-300">
                <Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...
              </span>
            ) : (
              "Autosave aktif"
            )}
          </div>
        </div>
      </div>

      {/* --- Section 1: Profil --- */}
      <SectionContainer>
        <SectionHeading icon={<User size={20} />} title="Profil Saya" />

        {editMode ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-6"
          >
            <div className="flex flex-col items-center mb-6">
              <div
                className="relative group cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-gray-700 group-hover:border-green-500 transition-colors">
                  <ImageWithFallback
                    src={formData.avatar || "/default-avatar.png"}
                    alt="Profile"
                    width={112}
                    height={112}
                    className="object-cover w-full h-full"
                    fallbackText="No Avatar"
                  />
                </div>
                {/* Tombol Ganti Avatar Acak */}
                <button
                  type="button"
                  onClick={handleRandomAvatar}
                  className="absolute bottom-0 right-0 p-2 bg-green-600 rounded-full text-white hover:bg-green-500 shadow-lg transition-transform hover:scale-110"
                  title="Ganti Avatar Acak"
                >
                  <Edit size={16} />
                </button>
              </div>
              <div className="text-xs text-gray-500 mt-3">
                Klik tombol hijau untuk ganti avatar acak
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <InputField
                label="Nama Lengkap"
                value={formData.name}
                onChange={(v) => setFormData({ ...formData, name: v })}
              />
              <InputField
                label="Nomor Telepon"
                value={formData.phone}
                onChange={(v) => setFormData({ ...formData, phone: v })}
              />
              <div className="md:col-span-2">
                <label className="block text-sm text-gray-400 mb-1">Bio</label>
                <textarea
                  value={formData.bio}
                  onChange={(e) =>
                    setFormData({ ...formData, bio: e.target.value })
                  }
                  className="w-full bg-[#333333] rounded-lg px-4 py-2 text-white border border-gray-700 focus:border-green-500 focus:outline-none h-24 resize-none"
                />
              </div>
            </div>

            <div className="flex flex-col justify-end gap-3 pt-4 sm:flex-row">
              <button
                onClick={() => setEditMode(false)}
                className="rounded-lg px-4 py-2 text-gray-300 hover:bg-gray-800"
              >
                Batal
              </button>
              <button
                onClick={handleProfileSave}
                className="flex items-center justify-center gap-2 rounded-lg bg-green-600 px-6 py-2 text-white hover:bg-green-700 font-medium"
              >
                <Save size={18} /> Simpan Perubahan
              </button>
            </div>
          </motion.div>
        ) : (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-green-500/30 flex-shrink-0">
              <ImageWithFallback
                src={formData.avatar || "/default-avatar.png"}
                alt="Profile"
                width={80}
                height={80}
                className="object-cover w-full h-full"
                fallbackText="No Avatar"
              />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-semibold text-white">
                {formData.name}
              </h3>
              <div className="text-gray-400 text-sm">
                {userProfile?.data?.email}
              </div>
              <div className="text-gray-500 text-sm mt-1">
                {formData.bio || "Belum ada bio"}
              </div>
            </div>
            <button
              onClick={() => setEditMode(true)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-600 bg-[#555555]/50 px-4 py-2 text-sm text-white transition hover:bg-[#555555] sm:w-auto"
            >
              <Edit size={16} /> Edit Profil
            </button>
          </div>
        )}
      </SectionContainer>

      {/* --- Section 2: Keamanan --- */}
      <SectionContainer>
        <SectionHeading
          icon={<Shield size={20} />}
          title="Keamanan & Password"
        />
        <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-lg">
          <PasswordInput
            label="Password Saat Ini"
            value={password.current}
            show={showPassword.current}
            onChange={(v: any) => setPassword({ ...password, current: v })}
            onToggle={() =>
              setShowPassword({
                ...showPassword,
                current: !showPassword.current,
              })
            }
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordInput
              label="Password Baru"
              value={password.new}
              show={showPassword.new}
              onChange={(v: any) => setPassword({ ...password, new: v })}
              onToggle={() =>
                setShowPassword({ ...showPassword, new: !showPassword.new })
              }
            />
            <PasswordInput
              label="Konfirmasi"
              value={password.confirm}
              show={showPassword.confirm}
              onChange={(v: any) => setPassword({ ...password, confirm: v })}
              onToggle={() =>
                setShowPassword({
                  ...showPassword,
                  confirm: !showPassword.confirm,
                })
              }
            />
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSavingPassword || !password.current}
              className={`px-5 py-2 rounded-lg text-white font-medium transition ${
                !password.current
                  ? "bg-[#555555] cursor-not-allowed text-gray-400"
                  : "bg-green-600 hover:bg-green-700"
              }`}
            >
              {isSavingPassword ? "Memproses..." : "Update Password"}
            </button>
          </div>
        </form>
      </SectionContainer>

      {/* --- Section 3: Berlangganan --- */}
      <SectionContainer>
        <SectionHeading
          icon={<CreditCard size={20} />}
          title="Status Langganan"
        />
        {userProfile?.data?.subscription?.plan === "Free" ? (
          <div className="flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-gray-800 to-gray-700 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h3 className="text-lg font-bold text-white">Paket Gratis</h3>
              <div className="text-gray-400 text-sm">
                Upgrade ke Premium untuk akses tanpa batas.
              </div>
            </div>
            <button className="w-full rounded-lg bg-yellow-500 px-4 py-2 font-bold text-black hover:bg-yellow-600 sm:w-auto">
              Upgrade Premium
            </button>
          </div>
        ) : (
          <div className="bg-gradient-to-r from-green-900/80 to-green-800/80 rounded-xl p-6 border border-green-700/50">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <span className="text-sm text-green-300 font-semibold tracking-wider">
                  PAKET AKTIF
                </span>
                <h3 className="text-2xl font-bold text-white mt-1">
                  {userProfile?.data?.subscription?.plan || "Premium"}
                </h3>
              </div>
              <span className="bg-green-500/20 text-green-400 px-3 py-1 rounded-full text-xs font-bold border border-green-500/30">
                LUNAS
              </span>
            </div>
            <div className="space-y-1 text-sm text-gray-300">
              <div>
                Harga:{" "}
                <span className="font-semibold text-white">
                  {userProfile?.data?.subscription?.price || "Rp 59.000"}/bulan
                </span>
              </div>
              <div>
                Perpanjangan otomatis pada:{" "}
                <span className="font-semibold text-white">
                  {userProfile?.data?.subscription?.billingDate
                    ? new Date(
                        userProfile.data.subscription.billingDate,
                      ).toLocaleDateString()
                    : "-"}
                </span>
              </div>
            </div>
          </div>
        )}
      </SectionContainer>

      {/* --- Section 4: Tampilan & Bahasa --- */}
      <SectionContainer>
        <SectionHeading
          icon={<Globe size={20} />}
          title="Preferensi Aplikasi"
        />
        <div className="space-y-1">
          <SettingsItem
            title="Mode Gelap"
            description="Menggunakan tema gelap yang nyaman di mata"
            action={
              <ToggleSwitch
                isChecked={preferences.darkMode}
                onChange={() =>
                  updatePreference({ darkMode: !preferences.darkMode })
                }
              />
            }
          />
          <SettingsItem
            title="Putar Otomatis"
            description="Otomatis memutar episode selanjutnya"
            action={
              <ToggleSwitch
                isChecked={preferences.autoplay}
                onChange={() =>
                  updatePreference({ autoplay: !preferences.autoplay })
                }
              />
            }
          />
          <SettingsItem
            title="Preview Otomatis"
            description="Putar trailer pendek ketika memilih film atau serial"
            action={
              <ToggleSwitch
                isChecked={preferences.autoplayPreview}
                onChange={() =>
                  updatePreference({
                    autoplayPreview: !preferences.autoplayPreview,
                  })
                }
              />
            }
          />
          <SettingsItem
            title="Bahasa Aplikasi"
            action={
              <SelectBox
                value={preferences.language}
                onChange={(e: any) =>
                  updatePreference({ language: e.target.value })
                }
                options={["Bahasa Indonesia", "English", "日本語", "Español"]}
              />
            }
          />
          <SettingsItem
            title="Bahasa Subtitle Default"
            action={
              <SelectBox
                value={preferences.subtitleLanguage}
                onChange={(e: any) =>
                  updatePreference({ subtitleLanguage: e.target.value })
                }
                options={["Bahasa Indonesia", "English", "Off"]}
              />
            }
          />
          <SettingsItem
            title="Kualitas Streaming"
            description="Pilih kualitas default sesuai koneksi internet"
            action={
              <SelectBox
                value={preferences.defaultQuality}
                onChange={(e: any) =>
                  updatePreference({ defaultQuality: e.target.value })
                }
                options={["Auto", "480p", "720p", "1080p", "4K"]}
              />
            }
          />
          <SettingsItem
            title="Halaman Awal"
            description="Halaman pertama saat membuka dashboard"
            action={
              <SelectBox
                value={preferences.startPage}
                onChange={(e: any) =>
                  updatePreference({ startPage: e.target.value })
                }
                options={["Beranda", "Watchlist", "Favorit", "History"]}
              />
            }
            isLast
          />
        </div>
      </SectionContainer>

      <SectionContainer>
        <SectionHeading
          icon={<MonitorPlay size={20} />}
          title="Mode Menonton"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { title: "Cinema", desc: "Kontras tinggi dan fokus ke player.", icon: MonitorPlay },
            { title: "Santai", desc: "UI lebih terang dengan rekomendasi terlihat.", icon: Sparkles },
            { title: "Hemat Data", desc: "Kualitas adaptif dan preview otomatis dimatikan.", icon: Smartphone },
          ].map((mode) => (
            <button
              key={mode.title}
              onClick={() =>
                updatePreference({
                  watchMode: mode.title,
                  ...(mode.title === "Hemat Data"
                    ? { autoplayPreview: false, defaultQuality: "Auto" }
                    : {}),
                })
              }
              className={`rounded-2xl border p-4 text-left transition ${
                preferences.watchMode === mode.title
                  ? "border-green-400 bg-green-500/15 text-white shadow-lg shadow-green-950/40"
                  : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-green-500/40 hover:bg-white/[0.06]"
              }`}
            >
              <mode.icon className="mb-3 h-5 w-5 text-green-400" />
              <h3 className="font-semibold">{mode.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-400">
                {mode.desc}
              </p>
            </button>
          ))}
        </div>
      </SectionContainer>

      {/* --- Section 5: Notifikasi --- */}
      <SectionContainer>
        <SectionHeading
          icon={<Bell size={20} />}
          title="Pengaturan Notifikasi"
        />
        <div className="space-y-1">
          <SettingsItem
            title="Email Newsletter"
            description="Berita terbaru dan promo eksklusif"
            action={
              <ToggleSwitch
                isChecked={preferences.notifications.email}
                onChange={() => toggleNotification("email")}
              />
            }
          />
          <SettingsItem
            title="Notifikasi Push"
            description="Pemberitahuan langsung di perangkat"
            action={
              <ToggleSwitch
                isChecked={preferences.notifications.push}
                onChange={() => toggleNotification("push")}
              />
            }
          />
          <SettingsItem
            title="Rekomendasi Film"
            description="Saran tontonan sesuai seleramu"
            action={
              <ToggleSwitch
                isChecked={preferences.notifications.recommendations}
                onChange={() => toggleNotification("recommendations")}
              />
            }
          />
          <SettingsItem
            title="Update Watchlist"
            description="Ingatkan saat watchlist punya episode atau rilis baru"
            action={
              <ToggleSwitch
                isChecked={preferences.notifications.watchlistUpdates}
                onChange={() => toggleNotification("watchlistUpdates")}
              />
            }
            isLast
          />
        </div>
      </SectionContainer>

      {/* --- Section 6: Preferensi Konten --- */}
      <SectionContainer>
        <SectionHeading
          icon={<Film size={20} />}
          title="Personalisasi Konten"
        />
        <div className="mb-6">
          <h3 className="text-gray-300 font-medium mb-3 text-sm">
            Genre Favorit
          </h3>
          <div className="flex flex-wrap gap-2">
            {genres.map((genre) => (
              <button
                key={genre.id}
                onClick={() => handleGenreToggle(genre.name)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                  preferences.favoriteGenres.includes(genre.name)
                    ? "bg-green-600 text-white shadow-lg shadow-green-900/50 hover:bg-green-500"
                    : "bg-[#333333] text-gray-100 hover:bg-green-600 border border-gray-700"
                }`}
              >
                {genre.name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-gray-300 font-medium mb-3 text-sm">
            Rating Usia
          </h3>
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-gray-700 bg-[#222222] p-1 sm:inline-grid sm:grid-cols-4">
            {["Semua Umur", "7+", "13+", "18+"].map((rating) => (
              <button
                key={rating}
                onClick={() => updatePreference({ maturityRating: rating })}
                className={`rounded-xl px-4 py-2 text-sm transition-all ${
                  preferences.maturityRating === rating
                    ? "bg-green-600 text-white shadow-sm"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {rating}
              </button>
            ))}
          </div>
        </div>
      </SectionContainer>

      {/* --- Links Footer --- */}
      <div className="mt-8 grid gap-3 opacity-80 sm:grid-cols-2">
        <Link
          href="/support"
          className="block rounded-2xl bg-[#333333] p-4 text-center text-sm hover:bg-[#555555]"
        >
          Pusat Bantuan
        </Link>
        <Link
          href="/about"
          className="block rounded-2xl bg-[#333333] p-4 text-center text-sm hover:bg-[#555555]"
        >
          Tentang SlashVerse
        </Link>
      </div>
    </div>
  );
}

// --- UI Components ---

const SectionContainer = ({ children }: { children: React.ReactNode }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className="mb-5 rounded-3xl border border-white/10 bg-[#151515]/95 p-4 shadow-xl sm:p-6"
  >
    {children}
  </motion.div>
);

const SectionHeading = ({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) => (
  <div className="mb-5 flex items-center space-x-3 border-b border-gray-800 pb-4">
    <div className="text-green-500 bg-green-500/10 p-2 rounded-lg">{icon}</div>
    <h2 className="text-lg font-semibold text-white">{title}</h2>
  </div>
);

const InputField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) => (
  <div>
    <label className="block text-xs text-gray-400 mb-1.5 font-medium uppercase tracking-wide">
      {label}
    </label>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-gray-700 bg-[#333333] px-4 py-3 text-white transition-all focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
    />
  </div>
);

const PasswordInput = ({ label, value, show, onChange, onToggle }: any) => (
  <div>
    <label className="block text-xs text-gray-400 mb-1.5 font-medium uppercase tracking-wide">
      {label}
    </label>
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-gray-700 bg-[#333333] px-4 py-3 pr-11 text-white focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  </div>
);

const ToggleSwitch = ({
  isChecked,
  onChange,
}: {
  isChecked: boolean;
  onChange: () => void;
}) => (
  <div
    role="switch"
    aria-checked={isChecked}
    tabIndex={0}
    onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") onChange();
    }}
    className={`relative h-7 w-12 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 focus:ring-offset-[#151515] ${
      isChecked ? "bg-green-600" : "bg-[#333333]"
    }`}
    onClick={onChange}
  >
    <motion.div
      className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-sm"
      animate={{ x: isChecked ? 20 : 0 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
    />
  </div>
);

const SelectBox = ({ value, onChange, options }: any) => (
  <select
    value={value}
    onChange={onChange}
    className="w-full min-w-36 rounded-xl border border-gray-700 bg-[#333333] px-3 py-2.5 text-sm text-white focus:border-green-500 focus:outline-none sm:w-auto"
  >
    {options.map((opt: string) => (
      <option key={opt} value={opt}>
        {opt}
      </option>
    ))}
  </select>
);

const SettingsItem = ({ title, description, action, isLast = false }: any) => (
  <div
    className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between ${
      !isLast && "border-b border-gray-800"
    }`}
  >
    <div className="sm:pr-4">
      <h3 className="font-medium text-gray-200">{title}</h3>
      {description && (
        <div className="text-xs text-gray-500 mt-0.5">{description}</div>
      )}
    </div>
    <div className="w-full flex-shrink-0 sm:w-auto">{action}</div>
  </div>
);
