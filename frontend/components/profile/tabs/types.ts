import type { BetaDocument } from "@/types/betadocs";
import type { TopoDocument } from "@/types/topo";

export type AnyDoc = BetaDocument | TopoDocument;
export type DocWithType = (BetaDocument & { docType: 'beta' }) | (TopoDocument & { docType: 'topo' });

export const getTimestamp = (doc: AnyDoc) => {
  if (doc.updated_at) return new Date(doc.updated_at).getTime();
  if (doc.created_at) return new Date(doc.created_at).getTime();
  const id = doc.id;
  if (id && typeof id === 'string' && id.length === 24) {
    return parseInt(id.substring(0, 8), 16) * 1000;
  }
  return 0;
};
