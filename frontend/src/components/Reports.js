import { useEffect, useState } from "react";
import axios from "axios";
import { API } from "@/App";
import {
  Zap, Mail, MailCheck, RefreshCw, ChevronDown, ChevronUp,
  AlertCircle, FileText, Calendar
} from "lucide-react";

function ReportRow({ report, onSendEmail }) {
  const [expanded, setExpanded] = useState(false);
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    setSending(true);
    await onSendEmail(report.id);
    setSending(false);
  };

  return (
    <div className="border-b border-[#F3F4F6] last:border-0">
      <div className="grid grid-cols-12 gap-4 px-4 py-3 items-center hover:bg-[#F9FAFB] transition-colors duration-150">
        <div className="col-span-3 text-sm text-[#0A0F1A]">
          <div className="flex items-center gap-2">
            <Calendar size={12} className="text-[#4B5563]" />
            {new Date(report.created_at).toLocaleDateString()}
          </div>
          <div className="text-xs text-[#9CA3AF]">
            {new Date(report.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
        <div className="col-span-2">
          <span className={`text-[11px] px-2 py-0.5 font-medium ${report.type === 'scheduled'
            ? "bg-[#002FA7]/10 text-[#002FA7]"
            : "bg-[#F3F4F6] text-[#4B5563]"}`}>
            {report.type}
          </span>
        </div>
        <div className="col-span-2 text-sm font-medium text-[#0A0F1A]">
          {report.new_posts} posts
        </div>
        <div className="col-span-3 text-xs text-[#4B5563] truncate">
          {report.keywords_covered?.join(", ") || "—"}
        </div>
        <div className="col-span-2 flex items-center gap-2">
          {report.email_sent ? (
            <span className="flex items-center gap-1 text-[11px] text-green-600 bg-green-50 px-2 py-0.5">
              <MailCheck size={10} /> Sent
            </span>
          ) : (
            <button
              onClick={handleSend}
              disabled={sending}
              data-testid={`send-email-btn-${report.id}`}
              className="flex items-center gap-1 text-[11px] px-2 py-0.5 border border-[#002FA7] text-[#002FA7] hover:bg-[#002FA7] hover:text-white transition-colors duration-150"
            >
              {sending ? <RefreshCw size={10} className="animate-spin" /> : <Mail size={10} />}
              {sending ? "…" : "Send"}
            </button>
          )}
          <button
            onClick={() => setExpanded(!expanded)}
            data-testid={`expand-report-${report.id}`}
            className="p-1 text-[#4B5563] hover:text-[#0A0F1A] transition-colors duration-150"
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {expanded && report.summary && (
        <div className="px-4 pb-4 fade-in">
          <div className="bg-[#F0F4FF] border border-[#002FA7]/20 p-4">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#002FA7] font-medium mb-2">
              AI Summary
            </p>
            <p className="text-sm text-[#1e3a8a] leading-relaxed whitespace-pre-line">
              {report.summary}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const fetchReports = async () => {
    try {
      const res = await axios.get(`${API}/reports`);
      setReports(res.data);
    } catch {
      setError("Failed to load reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReports(); }, []);

  const showSuccess = (msg) => {
    setSuccess(msg);
    setError(null);
    setTimeout(() => setSuccess(null), 4000);
  };

  const handleGenerateReport = async () => {
    setGenerating(true);
    setError(null);
    try {
      await axios.post(`${API}/monitor/run`);
      showSuccess("Report generation started. It will appear here in ~30 seconds.");
      setTimeout(() => { fetchReports(); setGenerating(false); }, 8000);
    } catch (e) {
      setError(e.response?.data?.detail || "Failed to start report generation.");
      setGenerating(false);
    }
  };

  const handleSendEmail = async (reportId) => {
    try {
      const res = await axios.post(`${API}/reports/${reportId}/send`);
      if (res.data.sent) {
        showSuccess("Email report sent successfully!");
        fetchReports();
      } else {
        setError("Email sending failed. Check your Gmail settings.");
      }
    } catch (e) {
      setError(e.response?.data?.detail || "Failed to send email.");
    }
  };

  return (
    <div className="px-6 md:px-10 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>
            Reports
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">Monitor runs and email reports history.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchReports}
            data-testid="refresh-reports-btn"
            className="p-2 border border-[#E5E7EB] text-[#4B5563] hover:border-[#002FA7] hover:text-[#002FA7] transition-colors duration-200"
          >
            <RefreshCw size={16} />
          </button>
          <button
            onClick={handleGenerateReport}
            disabled={generating}
            data-testid="generate-report-btn"
            className="flex items-center gap-2 bg-[#002FA7] text-white px-5 py-2.5 text-sm font-medium hover:bg-[#001D6E] transition-colors duration-200 disabled:opacity-60"
          >
            {generating
              ? <><RefreshCw size={14} className="animate-spin" /> Generating…</>
              : <><Zap size={14} /> Generate Report Now</>
            }
          </button>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 mb-4 text-sm" data-testid="reports-error">
          <AlertCircle size={14} /> {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 mb-4 text-sm" data-testid="reports-success">
          {success}
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-[#E5E7EB]">
        {/* Table header */}
        <div className="grid grid-cols-12 gap-4 px-4 py-2 border-b border-[#E5E7EB] bg-[#F9FAFB]">
          <div className="col-span-3 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Date</div>
          <div className="col-span-2 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Type</div>
          <div className="col-span-2 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Posts</div>
          <div className="col-span-3 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Keywords</div>
          <div className="col-span-2 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Email</div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-[#4B5563]">Loading…</div>
        ) : reports.length === 0 ? (
          <div className="py-16 text-center">
            <FileText size={32} className="text-[#E5E7EB] mx-auto mb-3" />
            <p className="text-[#4B5563] font-medium">No reports yet</p>
            <p className="text-sm text-[#9CA3AF] mt-1">Click "Generate Report Now" to run your first monitoring job.</p>
          </div>
        ) : (
          reports.map(report => (
            <ReportRow
              key={report.id}
              report={report}
              onSendEmail={handleSendEmail}
            />
          ))
        )}
      </div>

      {reports.length > 0 && (
        <p className="text-xs text-[#4B5563] mt-3 text-right">{reports.length} report{reports.length !== 1 ? "s" : ""} total</p>
      )}
    </div>
  );
}
