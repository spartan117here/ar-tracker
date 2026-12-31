import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, ChevronDown, KeyRound, Moon, Pencil, Sun, X } from "lucide-react";
import { useAuth } from "@/app/providers/AuthProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { Badge, Button, Card, ErrorBanner, Input, PasswordInput } from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { arService } from "@/services/ar-service";

const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(150),
  email: z.string().trim().email("Enter a valid email address"),
});

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    new_password: z.string().min(8, "New password must be at least 8 characters"),
    confirm_password: z.string().min(1, "Please confirm your new password"),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

function getInitials(name: string | undefined): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { isLight, toggleTheme } = useTheme();

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: {
      full_name: user?.full_name ?? "",
      email: user?.email ?? "",
    },
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  const onSaveProfile = async (values: ProfileForm) => {
    setProfileSuccess(null);
    setProfileError(null);
    try {
      await arService.updateProfile(values);
      await refreshUser();
      setEditingProfile(false);
      setProfileSuccess("Profile updated.");
    } catch (err) {
      setProfileError(extractApiError(err));
    }
  };

  const onCancelEdit = () => {
    setEditingProfile(false);
    setProfileError(null);
    profileForm.reset({
      full_name: user?.full_name ?? "",
      email: user?.email ?? "",
    });
  };

  const onChangePassword = async (values: PasswordForm) => {
    setPwSuccess(null);
    setPwError(null);
    try {
      const res = await arService.changePassword(values.current_password, values.new_password);
      setPwSuccess(res.message);
      passwordForm.reset();
      await refreshUser();
    } catch (err) {
      setPwError(extractApiError(err));
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">Settings</h1>
        <p className="mt-0.5 text-xs text-slate-400">Manage your profile, appearance, and password.</p>
      </div>

      {/* Profile Card */}
      <Card className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-gold-500/60 bg-gold-500/15 text-lg font-bold text-gold-300">
              {getInitials(user?.full_name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-slate-100">{user?.full_name}</p>
              <p className="truncate text-xs text-slate-400">{user?.email}</p>
              <div className="mt-1.5">
                <Badge tone="gold" className="capitalize">
                  {user?.role}
                </Badge>
              </div>
            </div>
          </div>

          {!editingProfile && (
            <button
              type="button"
              onClick={() => {
                setProfileSuccess(null);
                setProfileError(null);
                setEditingProfile(true);
              }}
              aria-label="Edit profile"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-navy-600 bg-navy-800 text-slate-300 transition-colors hover:border-gold-500/50 hover:text-gold-300"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>

        {profileSuccess && !editingProfile && (
          <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            {profileSuccess}
          </div>
        )}

        {editingProfile && (
          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="mt-5 space-y-3.5 border-t border-navy-700/70 pt-4">
            {profileError && <ErrorBanner message={profileError} />}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Name</label>
              <Input type="text" {...profileForm.register("full_name")} />
              {profileForm.formState.errors.full_name && (
                <p className="mt-1 text-xs text-rose-400">{profileForm.formState.errors.full_name.message}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Email</label>
              <Input type="email" {...profileForm.register("email")} />
              {profileForm.formState.errors.email && (
                <p className="mt-1 text-xs text-rose-400">{profileForm.formState.errors.email.message}</p>
              )}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Button type="button" variant="secondary" className="flex-1" onClick={onCancelEdit}>
                <X className="h-4 w-4" />
                Cancel
              </Button>
              <Button type="submit" variant="primary" className="flex-1" disabled={profileForm.formState.isSubmitting}>
                <Check className="h-4 w-4" />
                {profileForm.formState.isSubmitting ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Appearance / Theme Toggle */}
      <Card className="px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-800 text-gold-400">
              {isLight ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-100">Light Theme</p>
              <p className="text-xs text-slate-400">{isLight ? "White interface active" : "Dark interface active"}</p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isLight}
            aria-label="Toggle light theme"
            onClick={toggleTheme}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors ${
              isLight ? "border-gold-500 bg-gold-500" : "border-navy-600 bg-navy-800"
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                isLight ? "translate-x-7" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </Card>

      {/* Collapsible Change Password */}
      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => {
            setPasswordOpen((o) => !o);
            setPwError(null);
            setPwSuccess(null);
          }}
          aria-expanded={passwordOpen}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-navy-800/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-800 text-gold-400">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-100">Change Password</p>
              <p className="text-xs text-slate-400">Update your account password</p>
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
              passwordOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {passwordOpen && (
          <form
            onSubmit={passwordForm.handleSubmit(onChangePassword)}
            className="space-y-3.5 border-t border-navy-700/70 p-5"
          >
            {pwError && <ErrorBanner message={pwError} />}
            {pwSuccess && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {pwSuccess}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Current Password</label>
              <PasswordInput autoComplete="current-password" {...passwordForm.register("current_password")} />
              {passwordForm.formState.errors.current_password && (
                <p className="mt-1 text-xs text-rose-400">
                  {passwordForm.formState.errors.current_password.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">New Password</label>
              <PasswordInput autoComplete="new-password" {...passwordForm.register("new_password")} />
              {passwordForm.formState.errors.new_password && (
                <p className="mt-1 text-xs text-rose-400">
                  {passwordForm.formState.errors.new_password.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Confirm New Password</label>
              <PasswordInput autoComplete="new-password" {...passwordForm.register("confirm_password")} />
              {passwordForm.formState.errors.confirm_password && (
                <p className="mt-1 text-xs text-rose-400">
                  {passwordForm.formState.errors.confirm_password.message}
                </p>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={passwordForm.formState.isSubmitting}
            >
              {passwordForm.formState.isSubmitting ? "Updating..." : "Update Password"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
