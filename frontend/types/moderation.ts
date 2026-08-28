import { z } from "zod";

export const ReportTargetTypeSchema = z.enum([
  "beta",
  "topo",
  "route",
  "crag",
  "chat_message",
  "user",
  "beta_comment",
  "topo_comment",
]);
export type ReportTargetType = z.infer<typeof ReportTargetTypeSchema>;

export const ReportReasonSchema = z.enum([
  "spam",
  "inappropriate",
  "harassment",
  "misinformation",
  "other",
]);
export type ReportReason = z.infer<typeof ReportReasonSchema>;

export type ReportStatus = "pending" | "resolved" | "dismissed";
export type ReportResolutionAction = "content_deleted" | "user_suspended" | "no_action";

export const ReportCreateSchema = z.object({
  target_type: ReportTargetTypeSchema,
  target_id: z.string(),
  reason: ReportReasonSchema,
  description: z.string().max(1000).optional(),
});
export type ReportCreateRequest = z.infer<typeof ReportCreateSchema>;

export interface ReportOut {
  id: string;
  reporter_id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: ReportReason;
  description?: string | null;
  status: ReportStatus;
  content_snapshot: {
    title?: string;
    thumbnail_url?: string | null;
    author_id?: string | null;
    author_name?: string | null;
    conversation_id?: string;
    crag_id?: string;
  };
  created_at: string;
  resolved_at?: string | null;
  resolved_by?: string | null;
  resolution_action?: ReportResolutionAction | null;
}
