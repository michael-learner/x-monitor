import { useEffect, useState } from "react";
import axios from "axios";
import { API } from "@/App";
import { Plus, Trash2, ToggleLeft, ToggleRight, AlertCircle, Hash } from "lucide-react";

export default function Keywords() {
  const [keywords, setKeywords] = useState([]);
  const [newKw, setNewKw] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const fetchKeywords = async () => {
    try {
      const res = await axios.get(`${API}/keywords`);
      setKeywords(res.data);
    } catch {
      setError("Failed to load keywords.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchKeywords(); }, []);

  const showSuccess = (msg) => {
    setSuccess(msg);
    setError(null);
    setTimeout(() => setSuccess(null), 3000);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newKw.trim()) return;
    setAdding(true);
    setError(null);
    try {
      await axios.post(`${API}/keywords`, { keyword: newKw.trim() });
      setNewKw("");
      showSuccess(`"${newKw.trim()}" added successfully.`);
      fetchKeywords();
    } catch (e) {
      setError(e.response?.data?.detail || "Failed to add keyword.");
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id, kw) => {
    if (!window.confirm(`Delete keyword "${kw}"?`)) return;
    try {
      await axios.delete(`${API}/keywords/${id}`);
      showSuccess(`"${kw}" removed.`);
      fetchKeywords();
    } catch {
      setError("Failed to delete keyword.");
    }
  };

  const handleToggle = async (id, current) => {
    try {
      await axios.put(`${API}/keywords/${id}`, { active: !current });
      fetchKeywords();
    } catch {
      setError("Failed to update keyword.");
    }
  };

  return (
    <div className="px-6 md:px-10 py-8 max-w-3xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-black tracking-tight text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>
          Keywords
        </h1>
        <p className="text-sm text-[#4B5563] mt-1">Manage up to 5 keywords to monitor on X.</p>
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 mb-4 text-sm" data-testid="error-msg">
          <AlertCircle size={14} /> {error}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 px-4 py-3 mb-4 text-sm" data-testid="success-msg">
          {success}
        </div>
      )}

      {/* Add Form */}
      <form onSubmit={handleAdd} className="flex gap-3 mb-8">
        <div className="relative flex-1">
          <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="text"
            value={newKw}
            onChange={e => setNewKw(e.target.value)}
            placeholder="Enter keyword (e.g. OpenAI, Bitcoin)"
            maxLength={100}
            data-testid="keyword-input"
            className="w-full pl-8 pr-4 py-2.5 border border-[#E5E7EB] text-sm focus:outline-none focus:ring-2 focus:ring-[#002FA7] focus:border-[#002FA7] bg-white"
          />
        </div>
        <button
          type="submit"
          disabled={adding || keywords.length >= 5}
          data-testid="add-keyword-btn"
          className="flex items-center gap-2 bg-[#002FA7] text-white px-5 py-2.5 text-sm font-medium hover:bg-[#001D6E] transition-colors duration-200 disabled:opacity-50"
        >
          <Plus size={14} />
          {adding ? "Adding…" : "Add Keyword"}
        </button>
      </form>

      {/* Keyword limit note */}
      {keywords.length >= 5 && (
        <p className="text-xs text-[#D97706] mb-4 flex items-center gap-1">
          <AlertCircle size={12} /> Maximum of 5 keywords reached.
        </p>
      )}

      {/* Keywords list */}
      <div className="bg-white border border-[#E5E7EB]">
        {/* Table header */}
        <div className="grid grid-cols-12 gap-4 px-4 py-2 border-b border-[#E5E7EB] bg-[#F9FAFB]">
          <div className="col-span-6 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Keyword</div>
          <div className="col-span-2 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Status</div>
          <div className="col-span-3 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Added</div>
          <div className="col-span-1 text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium">Actions</div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-[#4B5563]">Loading…</div>
        ) : keywords.length === 0 ? (
          <div className="py-12 text-center">
            <Hash size={32} className="text-[#E5E7EB] mx-auto mb-3" />
            <p className="text-[#4B5563] font-medium">No keywords yet</p>
            <p className="text-sm text-[#9CA3AF] mt-1">Add your first keyword above to start monitoring.</p>
          </div>
        ) : keywords.map((kw, i) => (
          <div
            key={kw.id}
            data-testid={`keyword-row-${i}`}
            className="grid grid-cols-12 gap-4 px-4 py-3 items-center border-b border-[#F3F4F6] last:border-0 hover:bg-[#F9FAFB] transition-colors duration-150 fade-in"
            style={{ animationDelay: `${i * 0.05}s` }}
          >
            <div className="col-span-6">
              <span className="font-medium text-[#0A0F1A] text-sm">{kw.keyword}</span>
            </div>
            <div className="col-span-2">
              <span className={`text-[11px] px-2 py-1 font-medium ${kw.active
                ? "bg-[#002FA7]/10 text-[#002FA7]"
                : "bg-gray-100 text-gray-500"}`}>
                {kw.active ? "Active" : "Paused"}
              </span>
            </div>
            <div className="col-span-3 text-xs text-[#4B5563]">
              {new Date(kw.created_at).toLocaleDateString()}
            </div>
            <div className="col-span-1 flex items-center gap-1">
              <button
                onClick={() => handleToggle(kw.id, kw.active)}
                data-testid={`toggle-kw-${i}`}
                title={kw.active ? "Pause" : "Activate"}
                className="p-1 text-[#4B5563] hover:text-[#002FA7] transition-colors duration-150"
              >
                {kw.active ? <ToggleRight size={18} className="text-[#002FA7]" /> : <ToggleLeft size={18} />}
              </button>
              <button
                onClick={() => handleDelete(kw.id, kw.keyword)}
                data-testid={`delete-kw-${i}`}
                title="Delete"
                className="p-1 text-[#4B5563] hover:text-[#FF2B2B] transition-colors duration-150"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {keywords.length > 0 && (
        <p className="text-xs text-[#4B5563] mt-3 text-right">
          {keywords.length}/5 keywords used
        </p>
      )}
    </div>
  );
}
