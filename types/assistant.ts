export type AssistantStatus = "draft" | "published" | "paused";

export interface Assistant {
  id: string;
  workspace_id: string;
  public_id: string;
  name: string;
  business_description: string;
  instructions: string;
  language: string;
  fallback_message: string;
  status: AssistantStatus;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  website_url: string | null;
}
