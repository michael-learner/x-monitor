import { useEffect, useState } from "react";
import axios from "axios";
import { API } from "@/App";
import { Save, RefreshCw, AlertCircle, CheckCircle, Clock, Mail, Calendar, ToggleLeft, ToggleRight, KeyRound } from "lucide-react";

export default function Settings() {
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState({
    schedule_time: "08:00",
    email_enabled: true,
    email_recipient: "",
    schedule_active: true,
    twitter_bearer_token: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [schedulerInfo, setSchedulerInfo] = useState(null);

  const fetchSettings = async () => {
    try {
      const [settRes, schedRes] = await Promise.all([
        axios.get(`${API}/settings`),
        axios.get(`${API}/scheduler/status`),
      ]);
      setSettings(settRes.data);
      setForm({
        schedule_time: settRes.data.schedule_time || "08:00",
        email_enabled: settRes.data.email_enabled ?? true,
        email_recipient: settRes.data.email_recipient || "",
        schedule_active: settRes.data.schedule_active ?? true,
        twitter_bearer_token: settRes.data.twitter_bearer_token || "",
      });
      setSchedulerInfo(schedRes.data);
    } catch {
      setError("Failed to load settings.");
    }
  };

  useEffect(() => { fetchSettings(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await axios.put(`${API}/settings`, form);
      setSuccess("Settings saved successfully.");
      setTimeout(() => setSuccess(null), 3000);
      fetchSettings();
    } catch (e) {
      setError(e.response?.data?.detail || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const nextRun = schedulerInfo?.next_run
    ? new Date(schedulerInfo.next_run).toLocaleString()
    : null;

  return (
    <div className="px-6 md:px-10 py-8 max-w-2xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-black tracking-tight text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>
          Settings
        </h1>
        <p className="text-sm text-[#4B5563] mt-1">Configure monitoring schedule and email delivery.</p>
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 mb-4 text-sm" data-testid="settings-error">
          <AlertCircle size={14} /> {error}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 px-4 py-3 mb-4 text-sm" data-testid="settings-success">
          <CheckCircle size={14} /> {success}
        </div>
      )}

      {/* Scheduler status */}
      {schedulerInfo && (
        <div className="bg-[#F9FAFB] border border-[#E5E7EB] p-4 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${schedulerInfo.running ? 'bg-green-500' : 'bg-gray-400'}`} />
            <span className="text-sm font-medium text-[#0A0F1A]">
              Scheduler {schedulerInfo.running ? "Running" : "Stopped"}
            </span>
          </div>
          {nextRun && (
            <div className="flex items-center gap-1 text-xs text-[#4B5563]">
              <Clock size={12} />
              Next run: {nextRun}
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Schedule Section */}
        <div className="bg-white border border-[#E5E7EB] p-6">
          <div className="flex items-center gap-2 mb-5">
            <Calendar size={16} className="text-[#002FA7]" />
            <h2 className="text-base font-bold text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>
              Monitoring Schedule
            </h2>
          </div>

          {/* Schedule Active Toggle */}
          <div className="flex items-center justify-between mb-5 pb-5 border-b border-[#E5E7EB]">
            <div>
              <p className="text-sm font-medium text-[#0A0F1A]">Automatic Monitoring</p>
              <p className="text-xs text-[#4B5563] mt-0.5">Enable daily scheduled runs</p>
            </div>
            <button
              type="button"
              onClick={() => setForm(f => ({ ...f, schedule_active: !f.schedule_active }))}
              data-testid="schedule-active-toggle"
              className="text-[#002FA7] hover:text-[#001D6E] transition-colors"
            >
              {form.schedule_active
                ? <ToggleRight size={28} />
                : <ToggleLeft size={28} className="text-[#9CA3AF]" />
              }
            </button>
          </div>

          {/* Schedule Time */}
          <div>
            <label className="block text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium mb-2">
              Daily Run Time
            </label>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="time"
                  value={form.schedule_time}
                  onChange={e => setForm(f => ({ ...f, schedule_time: e.target.value }))}
                  disabled={!form.schedule_active}
                  data-testid="schedule-time-input"
                  className="pl-9 pr-4 py-2.5 border border-[#E5E7EB] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#002FA7] focus:border-[#002FA7] disabled:bg-[#F9FAFB] disabled:text-[#9CA3AF]"
                />
              </div>
              <span className="text-xs text-[#4B5563]">UTC time</span>
            </div>
          </div>
        </div>

        {/* Email Section */}
        <div className="bg-white border border-[#E5E7EB] p-6">
          <div className="flex items-center gap-2 mb-5">
            <Mail size={16} className="text-[#002FA7]" />
            <h2 className="text-base font-bold text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>
              Email Delivery
            </h2>
          </div>

          {/* Email enabled toggle */}
          <div className="flex items-center justify-between mb-5 pb-5 border-b border-[#E5E7EB]">
            <div>
              <p className="text-sm font-medium text-[#0A0F1A]">Send Email Reports</p>
              <p className="text-xs text-[#4B5563] mt-0.5">Automatically email after each monitoring run</p>
            </div>
            <button
              type="button"
              onClick={() => setForm(f => ({ ...f, email_enabled: !f.email_enabled }))}
              data-testid="email-enabled-toggle"
              className="text-[#002FA7] hover:text-[#001D6E] transition-colors"
            >
              {form.email_enabled
                ? <ToggleRight size={28} />
                : <ToggleLeft size={28} className="text-[#9CA3AF]" />
              }
            </button>
          </div>

          {/* Recipient */}
          <div>
            <label className="block text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium mb-2">
              Report Recipient Email
            </label>
            <input
              type="email"
              value={form.email_recipient}
              onChange={e => setForm(f => ({ ...f, email_recipient: e.target.value }))}
              disabled={!form.email_enabled}
              placeholder="you@example.com"
              data-testid="email-recipient-input"
              className="w-full px-4 py-2.5 border border-[#E5E7EB] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#002FA7] focus:border-[#002FA7] disabled:bg-[#F9FAFB] disabled:text-[#9CA3AF]"
            />
          </div>
        </div>

        {/* Save */}
        <div className="bg-white border border-[#E5E7EB] p-6">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-4 h-4 bg-[#0A0F1A] flex items-center justify-center">
              <span className="text-white text-[8px] font-black">X</span>
            </div>
            <h2 className="text-base font-bold text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>
              Twitter / X API
            </h2>
          </div>
          <div>
            <label className="block text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium mb-2">
              Bearer Token
            </label>
            <p className="text-xs text-[#4B5563] mb-3">
              If the token is invalid (401 error), regenerate it at{" "}
              <a href="https://developer.twitter.com/en/portal/dashboard" target="_blank" rel="noopener noreferrer" className="text-[#002FA7] underline">
                developer.twitter.com
              </a>{" "}
              and paste the new one here.
            </p>
            <input
              type="password"
              value={form.twitter_bearer_token}
              onChange={e => setForm(f => ({ ...f, twitter_bearer_token: e.target.value }))}
              placeholder="AAAA... (leave blank to use default from config)"
              data-testid="twitter-token-input"
              className="w-full px-4 py-2.5 border border-[#E5E7EB] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#002FA7] focus:border-[#002FA7] font-mono"
            />
          </div>
        </div>

        {/* Save button */}
        <button
          type="submit"
          disabled={saving}
          data-testid="save-settings-btn"
          className="flex items-center gap-2 bg-[#002FA7] text-white px-6 py-3 text-sm font-medium hover:bg-[#001D6E] transition-colors duration-200 disabled:opacity-60"
        >
          {saving
            ? <><RefreshCw size={14} className="animate-spin" /> Saving…</>
            : <><Save size={14} /> Save Settings</>
          }
        </button>
      </form>
    </div>
  );
}
