import "server-only";
import { getAiEnv } from "@/lib/env/server";
import { OpenAIChatModel } from "@/server/ai/providers/openai-chat";
import type { ChatModel } from "./types";

let model: ChatModel | undefined;

/** The one place the active chat model is chosen. */
export function getChatModel(): ChatModel {
  if (!model) model = new OpenAIChatModel(getAiEnv().OPENAI_API_KEY);
  return model;
}

export * from "./types";
