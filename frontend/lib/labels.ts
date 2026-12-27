// Words shared by the server and the admin pages. No imports, so the browser bundle stays free of server code.
export const REJECT_REASONS = {
  spam: "Spam or fake",
  abusive: "Abusive, harassing or obscene",
  private_info: "Shares someone's personal information",
  unrelated: "Not about the product",
  illegal: "Illegal content",
  trade_secret: "Confidential business information",
} as const;
export type RejectReason = keyof typeof REJECT_REASONS;

export const STATUS_LABELS = { submitted: "Pending", approved: "Published", rejected: "Hidden" } as const;
export type Status = keyof typeof STATUS_LABELS;

export const NO_CONNECTION = "Couldn't connect. Check your connection and try again.";
