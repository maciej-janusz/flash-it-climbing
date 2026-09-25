import { api } from "./api";

export const adminApi = {
  sendNotificationEmail: async (subject: string, bodyHtml: string): Promise<{ recipients: number }> => {
    const res = await api("/v1/admin/notifications/email", {
      method: "POST",
      body: JSON.stringify({ subject, body_html: bodyHtml }),
    });
    return res.json();
  },
};
