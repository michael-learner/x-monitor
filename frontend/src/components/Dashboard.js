import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { API } from "@/App";
import {
  Hash, FileText, Clock, RefreshCw, ExternalLink,
  Heart, Repeat2, Calendar, Zap, AlertCircle
} from "lucide-react";

function StatCard({ label, value, icon: Icon, sub, color = "#002FA7" }) {
  return (
    <div className="bg-white border border-[#E5E7EB] p-5 fade-in hover:border-[#002FA7] transition-colors duration-200">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#4B5563] font-medium mb-1">{label}</p>
          <p className="text-3xl font-black text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>{value}</p>
          {sub && <p className="text-xs text-[#4B5563] mt-1">{sub}</p>}
        </div>
        <div className="p-2" style={{ background: `${color}15` }}>
          <Icon size={18} style={{ color }} />
        </div>
      </div>
    </div>
  );
}

function PostCard({ post, index }) {
  return (
    <div
      className={`bg-white border border-[#E5E7EB] p-4 hover:border-[#002FA7] hover:shadow-sm transition-all duration-200 fade-in stagger-${Math.min(index + 1, 5)}`}
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="bg-[#002FA7]/10 text-[#002FA7] text-[11px] font-medium px-2 py-0.5 uppercase tracking-wide">
          #{post.keyword}
        </span>
        <span className="text-xs text-[#4B5563]">@{post.author_username}</span>
        <span className="text-xs text-[#9CA3AF] ml-auto">
          {new Date(post.created_at).toLocaleDateString()}
        </span>
      </div>
      <p className="text-sm text-[#0A0F1A] leading-relaxed mb-3">{post.text}</p>
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1 text-xs text-[#4B5563]">
          <Heart size={12} /> {post.likes}
        </span>
        <span className="flex items-center gap-1 text-xs text-[#4B5563]">
          <Repeat2 size={12} /> {post.retweets}
        </span>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto flex items-center gap-1 text-xs text-[#002FA7] hover:underline"
        >
          View <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState({ keywords: 0, posts: 0, reports: 0 });
  const [posts, setPosts] = useState([]);
  const [latestReport, setLatestReport] = useState(null);
  const [schedulerStatus, setSchedulerStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [filterKw, setFilterKw] = useState("");
  const [keywords, setKeywords] = useState([]);

  const fetchAll = useCallback(async () => {
    try {
      const [kwRes, postsRes, reportsRes, schedRes] = await Promise.all([
        axios.get(`${API}/keywords`),
        axios.get(`${API}/posts?limit=30`),
        axios.get(`${API}/reports?limit=1`),
        axios.get(`${API}/scheduler/status`),
      ]);
      setKeywords(kwRes.data);
      setStats({
        keywords: kwRes.data.length,
        posts: postsRes.data.length,
        reports: reportsRes.data.length > 0 ? reportsRes.data[0].total_posts || 0 : 0,
      });
      setPosts(postsRes.data);
      const latestRep = reportsRes.data[0] || null;
      setLatestReport(latestRep);
      setSchedulerStatus(schedRes.data);
      // Surface Twitter API errors from last report
      if (latestRep?.errors?.length > 0) {
        const firstErr = latestRep.errors[0];
        if (firstErr.includes("401")) {
          setError("Twitter API: 401 Unauthorized — your Bearer Token is invalid or expired. Please regenerate it in the Twitter Developer Portal and update it in Settings.");
        } else if (firstErr.includes("403")) {
          setError("Twitter API: 403 Forbidden — your API access level doesn't support search. Upgrade to Basic tier at developer.twitter.com.");
        } else if (firstErr.includes("429")) {
          setError("Twitter API: Rate limit reached. The monitor will retry on the next scheduled run.");
        } else {
          setError(`Twitter API error: ${firstErr}`);
        }
      } else {
        setError(null);
      }
    } catch (e) {
      setError("Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  const handleRunMonitor = async () => {
    setRunning(true);
    try {
      await axios.post(`${API}/monitor/run`);
      setTimeout(() => {
        fetchAll();
        setRunning(false);
      }, 4000);
    } catch (e) {
      setError("Failed to start monitoring job.");
      setRunning(false);
    }
  };

  const filteredPosts = filterKw
    ? posts.filter(p => p.keyword === filterKw)
    : posts;

  const nextRun = schedulerStatus?.next_run
    ? new Date(schedulerStatus.next_run).toLocaleString()
    : "—";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw size={24} className="animate-spin text-[#002FA7]" />
      </div>
    );
  }

  return (
    <div className="px-6 md:px-10 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>
            Dashboard
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">Real-time X monitoring overview</p>
        </div>
        <button
          onClick={handleRunMonitor}
          disabled={running}
          data-testid="run-monitor-btn"
          className="flex items-center gap-2 bg-[#002FA7] text-white px-5 py-2.5 text-sm font-medium hover:bg-[#001D6E] transition-colors duration-200 disabled:opacity-60"
        >
          {running
            ? <><RefreshCw size={14} className="animate-spin" /> Running…</>
            : <><Zap size={14} /> Run Monitor Now</>
          }
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 mb-6 text-sm">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Keywords" value={stats.keywords} icon={Hash} sub="Active tracking" />
        <StatCard label="Total Posts" value={posts.length} icon={FileText} sub="Collected" color="#059669" />
        <StatCard
          label="Last Report"
          value={latestReport ? latestReport.new_posts : "—"}
          icon={Calendar}
          sub={latestReport ? latestReport.created_at?.slice(0, 10) : "Never run"}
          color="#7C3AED"
        />
        <StatCard
          label="Next Run"
          value={schedulerStatus?.job_active ? nextRun.split(",")[0] : "Off"}
          icon={Clock}
          sub={schedulerStatus?.job_active ? nextRun.split(",")[1]?.trim() : "Enable in settings"}
          color="#D97706"
        />
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Post feed */}
        <div className="lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-[#0A0F1A]" style={{ fontFamily: 'Chivo' }}>
              Recent Posts
            </h2>
            <div className="flex items-center gap-2">
              <select
                value={filterKw}
                onChange={e => setFilterKw(e.target.value)}
                data-testid="keyword-filter"
                className="text-xs border border-[#E5E7EB] bg-white text-[#0A0F1A] px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#002FA7]"
              >
                <option value="">All Keywords</option>
                {keywords.map(k => (
                  <option key={k.id} value={k.keyword}>{k.keyword}</option>
                ))}
              </select>
              <button
                onClick={fetchAll}
                data-testid="refresh-posts-btn"
                className="p-1.5 border border-[#E5E7EB] text-[#4B5563] hover:border-[#002FA7] hover:text-[#002FA7] transition-colors duration-200"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="bg-white border border-[#E5E7EB] p-12 text-center">
              <Hash size={32} className="text-[#E5E7EB] mx-auto mb-3" />
              <p className="text-[#4B5563] font-medium">No posts yet</p>
              <p className="text-sm text-[#9CA3AF] mt-1">
                Add keywords and run the monitor to start collecting posts.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((post, i) => (
                <PostCard key={post.id} post={post} index={i} />
              ))}
            </div>
          )}
        </div>

        {/* AI Summary */}
        <div className="lg:col-span-1">
          <h2 className="text-xl font-bold text-[#0A0F1A] mb-4" style={{ fontFamily: 'Chivo' }}>
            AI Summary
          </h2>
          {latestReport?.summary ? (
            <div
              data-testid="ai-summary-panel"
              className="bg-[#F0F4FF] border border-[#002FA7]/20 p-5"
            >
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#002FA7] font-medium mb-3">
                Latest Report — {latestReport.created_at?.slice(0, 10)}
              </p>
              <p className="text-sm text-[#1e3a8a] leading-relaxed whitespace-pre-line">
                {latestReport.summary}
              </p>
            </div>
          ) : (
            <div className="bg-[#F0F4FF] border border-[#002FA7]/20 p-5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#002FA7] font-medium mb-3">AI Analysis</p>
              <p className="text-sm text-[#4B5563]">
                Run the monitor to generate your first AI-powered summary.
              </p>
            </div>
          )}

          {/* Keyword status */}
          <h2 className="text-xl font-bold text-[#0A0F1A] mt-6 mb-4" style={{ fontFamily: 'Chivo' }}>
            Keyword Status
          </h2>
          <div className="space-y-2">
            {keywords.length === 0 ? (
              <p className="text-sm text-[#4B5563]">No keywords yet.</p>
            ) : keywords.map(kw => (
              <div key={kw.id} className="bg-white border border-[#E5E7EB] px-3 py-2 flex items-center justify-between">
                <span className="text-sm font-medium text-[#0A0F1A]">{kw.keyword}</span>
                <span className={`text-[11px] px-2 py-0.5 font-medium ${kw.active
                  ? "bg-[#002FA7]/10 text-[#002FA7]"
                  : "bg-gray-100 text-gray-500"
                }`}>
                  {kw.active ? "Active" : "Paused"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
