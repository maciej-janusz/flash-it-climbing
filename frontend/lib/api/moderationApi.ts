import { api } from "./api";
import type { ReportCreateRequest, ReportOut, ReportResolutionAction, ReportStatus } from "@/types/moderation";

export const moderationApi = {
  createReport: async (data: ReportCreateRequest): Promise<ReportOut> => {
    const res = await api("/v1/moderation/reports", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return res.json();
  },

  listReports: async (status?: ReportStatus, page = 1, limit = 20): Promise<ReportOut[]> => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) params.set("report_status", status);
    const res = await api(`/v1/moderation/reports?${params.toString()}`);
    return res.json();
  },

  resolveReport: async (reportId: string, action: ReportResolutionAction): Promise<ReportOut> => {
    const res = await api(`/v1/moderation/reports/${reportId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    return res.json();
  },

  dismissReport: async (reportId: string): Promise<ReportOut> => {
    const res = await api(`/v1/moderation/reports/${reportId}/dismiss`, {
      method: "POST",
    });
    return res.json();
  },
};
