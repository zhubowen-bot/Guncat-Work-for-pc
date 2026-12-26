// Codex 外部模型目录（model_catalog_json）的单条模板。
// 沿用 cc-switch 为原生 /responses 第三方供应商准备的中性模板（MIT），避免把 GPT 专属的
// freeform apply_patch / web_search 工具声明与 base_instructions 带给第三方模型。
export const CODEX_NATIVE_MODEL_TEMPLATE: Record<string, unknown> = {
  "slug": "native-responses-template",
  "display_name": "native-responses-template",
  "description": "native-responses-template",
  "base_instructions": "You are Codex, a coding agent. You and the user share the same workspace and collaborate to achieve the user's goals.",
  "default_reasoning_level": "high",
  "supported_reasoning_levels": [
    {
      "effort": "none",
      "description": "Disable Thinking"
    },
    {
      "effort": "high",
      "description": "Enabled Thinking"
    }
  ],
  "shell_type": "shell_command",
  "visibility": "list",
  "supported_in_api": true,
  "priority": 0,
  "supports_reasoning_summaries": true,
  "default_reasoning_summary": "none",
  "support_verbosity": false,
  "truncation_policy": {
    "mode": "bytes",
    "limit": 10000
  },
  "supports_parallel_tool_calls": false,
  "supports_image_detail_original": false,
  "context_window": 262144,
  "max_context_window": 262144,
  "effective_context_window_percent": 95,
  "experimental_supported_tools": [],
  "input_modalities": [
    "text",
    "image"
  ],
  "supports_search_tool": false
}
