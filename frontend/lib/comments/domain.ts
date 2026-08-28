import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";

export type CommentsDomain = "beta" | "topo";

type CommentsClient = Pick<typeof betaApi, "createComment" | "getComments" | "deleteComment">;

const REPORT_TARGET_TYPE = {
  beta: "beta_comment",
  topo: "topo_comment",
} as const;

export function getCommentsClient(domain: CommentsDomain): {
  api: CommentsClient;
  reportTargetType: (typeof REPORT_TARGET_TYPE)[CommentsDomain];
} {
  return {
    api: domain === "beta" ? betaApi : topoApi,
    reportTargetType: REPORT_TARGET_TYPE[domain],
  };
}
