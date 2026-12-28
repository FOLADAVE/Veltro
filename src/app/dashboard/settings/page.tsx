"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../../lib/supabase";
import { getProfile, updateProfile } from "../../../lib/db";
import { getEffectivePlan } from "../../../lib/plan";
import type { Profile } from "../../../lib/supabase";
import { Skeleton } from "../../../components/Skeletons";
import { AlertTriangle, Trash2, X, Upload, Image as ImageIcon } from "lucide-react";

function resizeLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(256 / img.width, 256 / img.height, 1);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Could not process image"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image"));
    };
    img.src = url;
  });
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    business_name: "",
    email: "",
    logo_data_url: "",
    bank_name: "",
    bank_account_number: "",
    bank_account_name: "",
  });
  const [logoError, setLogoError] = useState("");
  const [passwordForm, setPasswordForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const profileData = await getProfile(user.id);
      if (profileData) {
        setProfile(profileData);
        setForm({
          full_name: profileData.full_name || "",
          business_name: profileData.business_name || "",
          email: profileData.email || "",
          logo_data_url: profileData.logo_data_url || "",
          bank_name: profileData.bank_name || "",
          bank_account_number: profileData.bank_account_number || "",
          bank_account_name: profileData.bank_account_name || "",
        });
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleSaveProfile() {
    if (!profile) return;
    setSaving(true);
    setSuccess("");
    setError("");
    const { error } = await updateProfile(profile.id, {
      full_name: form.full_name,
      business_name: form.business_name,
      logo_data_url: form.logo_data_url || null,
      bank_name: form.bank_name || null,
      bank_account_number: form.bank_account_number || null,
      bank_account_name: form.bank_account_name || null,
    });
    if (error) {
      setError("Failed to save changes. Please try again.");
    } else {
      setSuccess("Profile updated successfully!");
      setTimeout(() => setSuccess(""), 3000);
    }
    setSaving(false);
  }

  async function handleLogoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setLogoError("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setLogoError("Choose a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Image must be smaller than 5 MB.");
      return;
    }
    try {
      const dataUrl = await resizeLogo(file);
      if (dataUrl.length > 250_000) {
        setLogoError("That image is too detailed. Try a simpler logo.");
        return;
      }
      setForm((prev) => ({ ...prev, logo_data_url: dataUrl }));
    } catch {
      setLogoError("Could not read that image. Try another file.");
    }
  }

  async function handleUpdatePassword() {
    if (!passwordForm.newPassword || !passwordForm.confirmPassword) return;
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setSavingPassword(true);
    setError("");
    setSuccess("");
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      password: passwordForm.newPassword,
    });
    if (error) {
      setError(error.message);
    } else {
      setSuccess("Password updated successfully!");
      setPasswordForm({ newPassword: "", confirmPassword: "" });
      setTimeout(() => setSuccess(""), 3000);
    }
    setSavingPassword(false);
  }

  async function handleDeleteAccount() {
    if (deleteConfirm !== "DELETE") return;

    setDeleting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/account/delete", { method: "POST" });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(body.error || "Failed to delete your account.");
      }

      const supabase = createClient();
      await supabase.auth.signOut();
      window.location.href = "/";
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete your account."
      );
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div>
        <Skeleton className="h-7 w-40 mb-2" />
        <Skeleton className="h-4 w-64 mb-8" />
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6"
          >
            <Skeleton className="h-4 w-28 mb-6" />
            <div className="flex flex-col gap-4 max-w-md">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-32" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const effectivePlan = profile
    ? getEffectivePlan(profile.plan, profile.plan_expires_at)
    : "free";

  return (
    <>
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white">Settings</h2>
        <p className="text-slate-400 text-sm mt-1">Manage your account preferences.</p>
      </div>

      {success && (
        <div className="bg-green-500/10 border border-green-500/20 text-green-400 text-sm rounded-xl px-4 py-3 mb-6">
          {success}
        </div>
      )}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-xl px-4 py-3 mb-6">
          {error}
        </div>
      )}

      {/* Profile */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
        <h3 className="text-white font-semibold mb-6">Profile</h3>
        <div className="flex flex-col gap-4 max-w-md">
          <div>
            <label className="text-slate-400 text-xs mb-1 block">Full Name</label>
            <input
              type="text"
              value={form.full_name}
              onChange={e => setForm(prev => ({ ...prev, full_name: e.target.value }))}
              placeholder="Your full name"
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="text-slate-400 text-xs mb-1 block">Business Name</label>
            <input
              type="text"
              value={form.business_name}
              onChange={e => setForm(prev => ({ ...prev, business_name: e.target.value }))}
              placeholder="Your business or agency name"
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="text-slate-400 text-xs mb-1 block">Email</label>
            <input
              type="email"
              value={form.email}
              disabled
              className="w-full bg-slate-800/50 border border-slate-700 text-slate-500 rounded-xl px-4 py-2.5 text-sm cursor-not-allowed"
            />
            <p className="text-slate-600 text-xs mt-1">Email cannot be changed here.</p>
          </div>

          {/* Plan */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white text-sm font-medium">
                  {effectivePlan === "pro" ? "Pro Plan" : "Free Plan"}
                </p>
                <p className="text-slate-500 text-xs mt-0.5">
                  {effectivePlan === "pro"
                    ? "You have access to all Pro features"
                    : "Upgrade to unlock all features"}
                </p>
              </div>
              {effectivePlan === "pro" ? (
                <span className="bg-indigo-500/20 text-indigo-400 text-xs px-3 py-1.5 rounded-full font-medium">
                  Active
                </span>
              ) : (
                
                 <a href="/dashboard/billing"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Upgrade to Pro
                </a>
              )}
            </div>
          </div>
  
          <button
            onClick={handleSaveProfile}
            disabled={saving}
            className="w-fit bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-2.5 px-6 rounded-xl text-sm transition-colors"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {/* Business Profile (used on PDF invoices) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h3 className="text-white font-semibold">Business Details</h3>
          <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-400 font-medium">
            Pro PDF invoices
          </span>
        </div>
        <p className="text-slate-400 text-sm mb-6">
          Your logo and bank account appear on the PDF invoices you send to clients.
        </p>
        <div className="flex flex-col gap-4 max-w-md">
          <div>
            <label className="text-slate-400 text-xs mb-2 block">Business Logo</label>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                {form.logo_data_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.logo_data_url} alt="Business logo" className="w-full h-full object-contain" />
                ) : (
                  <ImageIcon size={22} className="text-slate-600" />
                )}
              </div>
              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium px-3 py-2 rounded-lg cursor-pointer transition-colors w-fit">
                  <Upload size={14} />
                  {form.logo_data_url ? "Change logo" : "Upload logo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoChange}
                    className="hidden"
                  />
                </label>
                {form.logo_data_url && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, logo_data_url: "" }))}
                    className="text-slate-500 hover:text-red-400 text-xs w-fit transition-colors"
                  >
                    Remove logo
                  </button>
                )}
              </div>
            </div>
            {logoError && <p className="text-red-400 text-xs mt-2">{logoError}</p>}
            <p className="text-slate-600 text-xs mt-2">PNG, JPG or WebP, under 5 MB.</p>
          </div>
          <div>
            <label className="text-slate-400 text-xs mb-1 block">Bank Name</label>
            <input
              type="text"
              value={form.bank_name}
              onChange={e => setForm(prev => ({ ...prev, bank_name: e.target.value }))}
              placeholder="e.g. GTBank"
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="text-slate-400 text-xs mb-1 block">Account Name</label>
            <input
              type="text"
              value={form.bank_account_name}
              onChange={e => setForm(prev => ({ ...prev, bank_account_name: e.target.value }))}
              placeholder="e.g. Veltro Studio"
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="text-slate-400 text-xs mb-1 block">Account Number</label>
            <input
              type="text"
              inputMode="numeric"
              value={form.bank_account_number}
              onChange={e => setForm(prev => ({ ...prev, bank_account_number: e.target.value }))}
              placeholder="0123456789"
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            onClick={handleSaveProfile}
            disabled={saving}
            className="w-fit bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-2.5 px-6 rounded-xl text-sm transition-colors"
          >
            {saving ? "Saving..." : "Save Business Details"}
          </button>
        </div>
      </div>

      {/* Password */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
        <h3 className="text-white font-semibold mb-6">Change Password</h3>
        <div className="flex flex-col gap-4 max-w-md">
          <div>
            <label className="text-slate-400 text-xs mb-1 block">New Password</label>
            <input
              type="password"
              value={passwordForm.newPassword}
              onChange={e => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
              placeholder="••••••••"
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="text-slate-400 text-xs mb-1 block">Confirm New Password</label>
            <input
              type="password"
              value={passwordForm.confirmPassword}
              onChange={e => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
              placeholder="••••••••"
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            onClick={handleUpdatePassword}
            disabled={savingPassword}
            className="w-fit bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium py-2.5 px-6 rounded-xl text-sm transition-colors"
          >
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-slate-900 border border-red-500/20 rounded-xl p-6">
        <h3 className="text-red-400 font-semibold mb-2">Danger Zone</h3>
        <p className="text-slate-400 text-sm mb-4">
          Once you delete your account, there is no going back.
        </p>
        <button
          type="button"
          onClick={() => {
            setDeleteConfirm("");
            setShowDeleteModal(true);
          }}
          className="inline-flex items-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 font-medium py-2.5 px-6 rounded-xl text-sm transition-colors"
        >
          <Trash2 size={16} />
          Delete Account
        </button>
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="w-11 h-11 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="text-red-400" size={20} />
              </div>
              <button
                type="button"
                onClick={() => !deleting && setShowDeleteModal(false)}
                className="text-slate-500 hover:text-white transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <h3 className="text-white font-semibold mb-1">Delete your account?</h3>
            <p className="text-slate-400 text-sm mb-4">
              This permanently deletes your profile, clients, projects, invoices
              and payments. It cannot be undone.
            </p>

            <label className="text-slate-400 text-xs mb-1 block">
              Type <span className="text-red-400 font-semibold">DELETE</span> to
              confirm
            </label>
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              disabled={deleting}
              placeholder="DELETE"
              autoFocus
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-red-500 mb-5"
            />

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteConfirm !== "DELETE" || deleting}
                className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-medium py-2.5 px-5 rounded-xl text-sm transition-colors"
              >
                <Trash2 size={16} />
                {deleting ? "Deleting..." : "Delete forever"}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
                className="text-slate-400 hover:text-white text-sm font-medium py-2.5 px-4 rounded-xl transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
