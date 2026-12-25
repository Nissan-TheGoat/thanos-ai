// Which model handles each task. Model IDs change often: check https://openrouter.ai/models
export const MODELS = {
  classifier: 'google/gemini-2.5-flash-lite',
  code: 'anthropic/claude-sonnet-4.5',
  image: 'google/gemini-2.5-flash-image',
  research: 'perplexity/sonar',
  general: 'google/gemini-2.5-flash',
};

// Free-tier models on OpenRouter (set USE_FREE_MODELS=true).
// Image generation has no free model here, so image requests are refused in free mode.
export const FREE_MODELS = {
  classifier: 'deepseek/deepseek-chat-v3.1:free',
  code: 'qwen/qwen3-coder:free',
  image: null,
  research: 'deepseek/deepseek-chat-v3.1:free',
  general: 'deepseek/deepseek-chat-v3.1:free',
};
