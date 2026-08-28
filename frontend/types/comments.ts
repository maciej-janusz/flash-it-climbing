import { z } from "zod";

export const CommentOutSchema = z.object({
  id: z.string(),
  author_id: z.string(),
  author_name: z.string().nullable().optional(),
  author_picture: z.string().nullable().optional(),
  content: z.string().nullable(),
  parent_comment_id: z.string().nullable(),
  created_at: z.string(),
  is_deleted: z.boolean(),
});
export type CommentOut = z.infer<typeof CommentOutSchema>;

export interface CommentNode extends CommentOut {
  replies: CommentNode[];
}

export function buildCommentTree(comments: CommentOut[]): CommentNode[] {
  const nodes = new Map<string, CommentNode>();
  comments.forEach((comment) => {
    nodes.set(comment.id, { ...comment, replies: [] });
  });

  const roots: CommentNode[] = [];
  nodes.forEach((node) => {
    if (node.parent_comment_id) {
      const parent = nodes.get(node.parent_comment_id);
      if (parent) {
        parent.replies.push(node);
        return;
      }
    }
    roots.push(node);
  });

  return roots;
}

// Deleting a comment cascades to its whole reply subtree server-side (deleted
// comments are never fetched again), so local state needs to drop the same set.
export function collectWithDescendants(comments: CommentOut[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const c of comments) {
      if (c.parent_comment_id && ids.has(c.parent_comment_id) && !ids.has(c.id)) {
        ids.add(c.id);
        added = true;
      }
    }
  }
  return ids;
}
