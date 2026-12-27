// Codex 模型目录（model_catalog_json）的单条模板。
//
// 9.0 初版照搬了 cc-switch 给第三方中转用的「中性模板」，把 Codex 原生能力字段（apply_patch / web_search /
// 并行工具调用 / 完整 base_instructions / verbosity / 原图细节 / unified_exec 等）全砍掉了，导致工作模式退化成
// 「只有一个终端」。这里改为按随包 codex.exe 自带的原生模型条目（`codex debug models` 的 gpt-5.5）恢复完整能力；
// 各字段仍可被预设元数据（CodexPresets.ts）按模型覆盖。
import { CODEX_NATIVE_BASE_INSTRUCTIONS } from './CodexNativePrompt';

export const CODEX_NATIVE_MODEL_TEMPLATE: Record<string, unknown> = {
  slug: 'native-responses-template',
  display_name: 'native-responses-template',
  description: 'native-responses-template',
  base_instructions: CODEX_NATIVE_BASE_INSTRUCTIONS,
  default_reasoning_level: 'high',
  supported_reasoning_levels: [
    {
      effort: 'none',
      description: 'Disable Thinking'
    },
    {
      effort: 'high',
      description: 'Enabled Thinking'
    }
  ],
  // Codex 原生 shell 类型（unified_exec：可交互会话 PTY + write_stdin）
  shell_type: 'unified_exec',
  visibility: 'list',
  supported_in_api: true,
  priority: 0,
  supports_reasoning_summaries: true,
  default_reasoning_summary: 'auto',
  support_verbosity: true,
  default_verbosity: 'low',
  truncation_policy: {
    mode: 'tokens',
    limit: 10000
  },
  // 并行工具调用（原生目录不写该字段=默认开启；这里显式打开，避免再次被中性模板关掉）
  supports_parallel_tool_calls: true,
  supports_image_detail_original: true,
  // Codex 原生工具声明：freeform apply_patch（文件改动/diff 时间线）+ 原生联网搜索
  apply_patch_tool_type: 'freeform',
  web_search_tool_type: 'text_and_image',
  supports_search_tool: true,
  // 原生模型条目里按模型开放的工具；request_user_input_async / send_message_to_user_async / clock 等
  experimental_supported_tools: [
    'request_user_input_async',
    'send_message_to_user_async',
    'clock',
    'literature_search_query'
  ],
  // 让 Codex 注入原生的技能 / 插件 / Apps 使用说明
  include_skills_usage_instructions: true,
  include_plugin_usage_instructions: true,
  include_apps_usage_instructions: true,
  context_window: 262144,
  max_context_window: 262144,
  effective_context_window_percent: 95,
  input_modalities: ['text', 'image']
};
