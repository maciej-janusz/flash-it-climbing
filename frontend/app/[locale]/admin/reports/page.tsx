"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthContext";
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { moderationApi } from "@/lib/api/moderationApi";
import type { ReportOut, ReportStatus } from "@/types/moderation";
import { ReportCard } from "@/components/admin/ReportCard";
import { AdminNav } from "@/components/admin/AdminNav";

const TABS: ReportStatus[] = ["pending", "resolved", "dismissed"];
const PAGE_SIZE = 20;

export default function AdminReportsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const t = useTranslations("Admin");

  const [activeTab, setActiveTab] = useState<ReportStatus>("pending");
  const [reports, setReports] = useState<ReportOut[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (!authLoading && (!user || !user.is_superuser)) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const data = await moderationApi.listReports(activeTab, 1, PAGE_SIZE);
      setReports(data);
      setPage(1);
      setHasMore(data.length === PAGE_SIZE);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const more = await moderationApi.listReports(activeTab, nextPage, PAGE_SIZE);
      setReports((prev) => [...prev, ...more]);
      setPage(nextPage);
      setHasMore(more.length === PAGE_SIZE);
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (user?.is_superuser) {
      fetchReports();
    }
  }, [user, fetchReports]);

  if (authLoading || !user?.is_superuser) {
    return (
      <div className="min-h-dvh flex items-center justify-center pt-8">
        <Loader2 className="w-10 h-10 animate-spin text-flash-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-flash-bg text-white pt-8 pb-12">
      <div className="max-w-5xl mx-auto px-4 md:px-8">
        <h1 className="text-3xl font-black mb-8">{t("title")}</h1>
        <AdminNav />

        <div className="flex items-center gap-4 mb-8 border-b border-white/10 pb-4">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-lg font-bold transition-colors ${
                activeTab === tab ? "text-white" : "text-flash-text-muted hover:text-white/80"
              }`}
            >
              {t(`tab_${tab}`)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-flash-primary" />
          </div>
        ) : reports.length === 0 ? (
          <p className="text-flash-text-muted text-center py-12">{t("no_reports")}</p>
        ) : (
          <>
            <div className="space-y-4">
              {reports.map((report) => (
                <ReportCard key={report.id} report={report} onChanged={fetchReports} />
              ))}
            </div>
            {hasMore && (
              <div className="flex justify-center pt-6">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="px-8 py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-2xl transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {loadingMore && <Loader2 className="w-4 h-4 animate-spin text-flash-primary" />}
                  {t("load_more_reports")}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
