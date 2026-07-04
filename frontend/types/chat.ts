import { z } from "zod";

// Zod schemas corresponding to backend Pydantic models
export const MessageSchema = z.object({
  id: z.string(),
  conversation_id: z.string(),
  sender_id: z.string(),
  content: z.string().nullable(),
  created_at: z.string(),
  is_read: z.boolean(),
  is_deleted: z.boolean()
});

export const ParticipantDetailsSchema = z.object({
  id: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  picture: z.string().nullable().optional()
});

export const ConversationSchema = z.object({
  id: z.string(),
  participants: z.array(z.string()),
  participant_details: z.array(ParticipantDetailsSchema).optional(),
  updated_at: z.string(),
  last_message_preview: z.string().nullable(),
  has_unread: z.boolean().optional().default(false),
  unread_count: z.number().optional().default(0)
});

export type Message = z.infer<typeof MessageSchema>;
export type Conversation = z.infer<typeof ConversationSchema>;

export type ChatWebSocketMessage = 
  | { type: 'chat_message'; message: Message }
  | { type: 'user_status'; user_id: string; status: 'online' | 'offline' }
  | { type: 'typing'; user_id: string; is_typing: boolean }
  | { type: 'messages_read'; conversation_id: string; user_id: string }
  | { type: 'online_users_list'; users: string[] }
  | { type: 'message_deleted'; message_id: string; conversation_id: string };
