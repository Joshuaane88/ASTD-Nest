import "server-only";

import { createOpenAI } from "@ai-sdk/openai";
import { serverEnv } from "@/lib/env";

/**
 * Default OpenAI model for tradeoff explanations. Kept here so it can be
 * swapped in one place. A mid-tier model is plenty for this summarization task.
 */
export const RECOMMENDATION_MODEL = "gpt-4o";

/** Lazily construct the provider so the API key is only read on first use. */
export function getRecommendationModel() {
  const openai = createOpenAI({ apiKey: serverEnv.openaiApiKey });
  return openai(RECOMMENDATION_MODEL);
}
