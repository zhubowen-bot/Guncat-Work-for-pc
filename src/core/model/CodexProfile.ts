// Codex 引擎的设置模型（纯逻辑，无平台依赖）。
//
// 9.0 起电脑版把内部 Agent 引擎换成随包的 Codex CLI（app-server）。
// Codex 用自己的独立 CODEX_HOME（不读用户 ~/.codex、不做 ChatGPT 登录），
// 供应商全部由本应用管理：预置多供应商 + 自定义 API 快捷填写（参考 cc-switch），
// 生成 <CODEX_HOME>/config.toml + auth.json + 模型目录 JSON。
//
// 本文件负责：默认值 / 规整 / 模型元数据查询 / 配置文件合成（纯字符串，便于回归测试）。
import type {
  CodexOcrConfigDto,
  CodexProfileDto,
  CodexSettingsDto
} from '../../ipc/contract';
import { Constants } from '../common/Constants';
import { InteractiveTiers } from '../common/InteractiveTiers';
import { CODEX_DEFAULT_REASONING_LEVELS, codexPresetById, codexPresetModel } from './CodexPresets';
import { CODEX_NATIVE_MODEL_TEMPLATE } from '../codex/CodexModelTemplate';

/** Codex 支持（常见）的推理强度档位；由模型目录声明具体支持哪些 */
export const CODEX_EFFORT_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'low', label: '快速' },
  { id: 'medium', label: '均衡' },
  { id: 'high', label: '深度' },
  { id: 'xhigh', label: '极深' },
  { id: 'max', label: '最大' }
];

/** 交互模式的三档（沿用旧口径：off / low / high；off 在 Codex 里传 none） */
export const CODEX_INTERACTIVE_EFFORTS: Array<{ id: string; label: string; codex: string }> = [
  { id: 'high', label: '均衡', codex: 'high' },
  { id: 'low', label: '快速', codex: 'low' },
  { id: 'off', label: '关闭', codex: 'none' }
];

/**
 * 审批模式候选：界面上的一个选项会同时映射到 Codex 的 approval_policy + approvals_reviewer。
 *   · 「帮我批准」= on-request + auto_review：需要审批时由 Codex 的审查子代理自动评估风险并代为批准/拒绝；
 *   · 其余模式 = approvals_reviewer = user（需要审批时弹卡片由用户决定）。
 */
export const CODEX_APPROVAL_MODES: Array<{
  id: string;
  label: string;
  hint: string;
  policy: string;
  reviewer: 'user' | 'auto_review';
}> = [
  { id: 'on-request', label: '按需审批', hint: '需要越权或执行命令时向用户请求批准（推荐）', policy: 'on-request', reviewer: 'user' },
  { id: 'auto-review', label: '帮我批准', hint: '需要审批时由 Codex 自动审查风险后代为批准或拒绝，仅对高风险操作再询问', policy: 'on-request', reviewer: 'auto_review' },
  { id: 'untrusted', label: '严格审批', hint: '只自动放行可信命令，其余一律询问', policy: 'untrusted', reviewer: 'user' },
  { id: 'never', label: '从不审批', hint: '不向用户发起审批；配合「工作区可写」时命令直接在本机以完全权限执行', policy: 'never', reviewer: 'user' }
];

/** 当前设置对应的审批模式 id（界面下拉/菜单用） */
export function codexApprovalModeId(policy: string, reviewer: string): string {
  if (policy === 'on-request' && reviewer === 'auto_review') {
    return 'auto-review';
  }
  return policy;
}

/** 沙箱模式候选（对齐 Codex SandboxMode） */
export const CODEX_SANDBOX_OPTIONS: Array<{ id: string; label: string; hint: string }> = [
  { id: 'workspace-write', label: '工作区可写', hint: '只能修改当前会话工作区（推荐）' },
  { id: 'read-only', label: '只读', hint: '只允许读取，不允许写入' },
  { id: 'danger-full-access', label: '完全权限', hint: '不限制沙箱（谨慎使用）' }
];

/** 联网搜索候选（对齐 Codex WebSearchMode） */
export const CODEX_WEBSEARCH_OPTIONS: Array<{ id: string; label: string; hint: string }> = [
  { id: 'live', label: '实时搜索', hint: '允许 Codex 内置 web_search 实时联网（推荐）' },
  { id: 'cached', label: '缓存搜索', hint: '只使用缓存的搜索结果' },
  { id: 'disabled', label: '关闭', hint: '关闭 Codex 内置联网搜索' }
];

export function defaultTableOcrConfig(): CodexOcrConfigDto {
  // 表格识别不再有独立的默认模型：model 为空表示「跟随所选供应商方案的当前模型」
  return {
    profileId: '',
    baseUrl: '',
    apiKey: '',
    model: '',
    models: []
  };
}

/** 旧版默认的视觉模型名：仅用于从旧配置迁移时清掉，不再作为默认值使用 */
const LEGACY_OCR_MODEL = 'glm-4.6v-flash';

/**
 * 表格识别复用的供应商方案：指定了 profileId 用它（找不到时回退当前启用方案），
 * 没指定就跟随当前启用的供应商方案（'' = 跟随当前）。
 */
export function tableOcrProfile(settings: CodexSettingsDto): CodexProfileDto | undefined {
  const id = settings.tableOcr?.profileId ?? '';
  if (id !== '') {
    const found = settings.profiles.find((p) => p.id === id);
    if (found !== undefined) {
      return found;
    }
  }
  return activeCodexProfile(settings);
}

/**
 * 表格识别实际使用的模型：显式指定且仍在所选方案的模型列表里 → 用它；
 * 否则跟随所选方案的当前模型（模型与供应商方案保持同步，不再单独维护一份默认模型）。
 */
export function tableOcrModel(settings: CodexSettingsDto): string {
  const profile = tableOcrProfile(settings);
  const ocrModel = (settings.tableOcr?.model ?? '').trim();
  const models = profile?.models ?? [];
  if (ocrModel !== '' && (models.length === 0 || models.indexOf(ocrModel) >= 0)) {
    return ocrModel;
  }
  return profile?.model ?? ocrModel;
}

export function defaultCodexSettings(): CodexSettingsDto {
  return {
    profiles: [],
    activeProfileId: '',
    reasoningEffort: 'high',
    approvalPolicy: 'on-request',
    approvalReviewer: 'user',
    sandboxMode: 'workspace-write',
    webSearchMode: 'live',
    workEffort: 'high',
    interactiveEffort: 'low',
    interactiveTier: InteractiveTiers.DEFAULT_ID,
    tableOcr: defaultTableOcrConfig(),
    personalInstructions: ''
  };
}

function cleanModels(list: unknown): string[] {
  const out: string[] = [];
  if (Array.isArray(list)) {
    for (const raw of list) {
      if (typeof raw === 'string') {
        const name = raw.trim();
        if (name !== '' && out.indexOf(name) < 0) {
          out.push(name);
        }
      }
    }
  }
  return out;
}

export function normalizeProfile(input: Partial<CodexProfileDto> | null | undefined): CodexProfileDto {
  const src = input ?? {};
  const presetId = typeof src.presetId === 'string' && src.presetId !== '' ? src.presetId : 'custom';
  const preset = codexPresetById(presetId);
  const models = cleanModels(src.models);
  let model = typeof src.model === 'string' ? src.model.trim() : '';
  if (model !== '' && models.indexOf(model) < 0) {
    models.unshift(model);
  }
  if (model === '' && models.length > 0) {
    model = models[0];
  }
  if (models.length === 0 && preset !== undefined) {
    models.push(preset.model);
    model = preset.model;
  }
  return {
    id: typeof src.id === 'string' && src.id !== '' ? src.id : 'codex-profile-' + Date.now().toString(36),
    name: typeof src.name === 'string' && src.name.trim() !== '' ? src.name.trim() : (preset?.name ?? '自定义供应商'),
    presetId,
    baseUrl:
      typeof src.baseUrl === 'string' && src.baseUrl.trim() !== ''
        ? src.baseUrl.trim()
        : (preset?.baseUrl ?? ''),
    apiKey: typeof src.apiKey === 'string' ? src.apiKey.trim() : '',
    models,
    model
  };
}

export function normalizeCodexSettings(
  input: Partial<CodexSettingsDto> | null | undefined
): CodexSettingsDto {
  const base = defaultCodexSettings();
  const src = input ?? {};
  const profiles: CodexProfileDto[] = [];
  const seen = new Set<string>();
  if (Array.isArray(src.profiles)) {
    for (const raw of src.profiles) {
      const p = normalizeProfile(raw);
      if (seen.has(p.id)) {
        continue;
      }
      seen.add(p.id);
      profiles.push(p);
    }
  }
  let activeProfileId = typeof src.activeProfileId === 'string' ? src.activeProfileId : '';
  if (!profiles.some((p) => p.id === activeProfileId)) {
    activeProfileId = profiles.length > 0 ? profiles[0].id : '';
  }
  const tier = InteractiveTiers.normalize(
    typeof src.interactiveTier === 'string' ? src.interactiveTier : base.interactiveTier
  );
  const rawOcrModel = typeof src.tableOcr?.model === 'string' ? src.tableOcr.model.trim() : '';
  const ocrModel = rawOcrModel === LEGACY_OCR_MODEL ? '' : rawOcrModel;
  const ocrModels = cleanModels(src.tableOcr?.models).filter((m) => m !== LEGACY_OCR_MODEL);
  if (ocrModel !== '' && ocrModels.indexOf(ocrModel) < 0) {
    ocrModels.unshift(ocrModel);
  }
  const ocr: CodexOcrConfigDto = {
    profileId: typeof src.tableOcr?.profileId === 'string' ? src.tableOcr.profileId.trim() : '',
    baseUrl: typeof src.tableOcr?.baseUrl === 'string' ? src.tableOcr.baseUrl.trim() : '',
    apiKey: typeof src.tableOcr?.apiKey === 'string' ? src.tableOcr.apiKey.trim() : '',
    model: ocrModel,
    models: ocrModels
  };
  const approvalPolicy =
    typeof src.approvalPolicy === 'string' && src.approvalPolicy !== '' ? src.approvalPolicy : base.approvalPolicy;
  // 「帮我批准」（自动审查）只在 on-request 下有意义；其它审批策略一律回到用户审批
  const approvalReviewer =
    approvalPolicy === 'on-request' && src.approvalReviewer === 'auto_review' ? 'auto_review' : 'user';
  return {
    profiles,
    activeProfileId,
    reasoningEffort: typeof src.reasoningEffort === 'string' && src.reasoningEffort !== '' ? src.reasoningEffort : base.reasoningEffort,
    approvalPolicy,
    approvalReviewer,
    sandboxMode:
      typeof src.sandboxMode === 'string' && src.sandboxMode !== '' ? src.sandboxMode : base.sandboxMode,
    webSearchMode:
      typeof src.webSearchMode === 'string' && src.webSearchMode !== ''
        ? src.webSearchMode
        : base.webSearchMode,
    workEffort: typeof src.workEffort === 'string' && src.workEffort !== '' ? src.workEffort : base.workEffort,
    interactiveEffort:
      typeof src.interactiveEffort === 'string' && src.interactiveEffort !== ''
        ? src.interactiveEffort
        : base.interactiveEffort,
    interactiveTier: tier,
    tableOcr: ocr,
    personalInstructions:
      typeof src.personalInstructions === 'string' ? src.personalInstructions : ''
  };
}

export function activeCodexProfile(settings: CodexSettingsDto): CodexProfileDto | undefined {
  return settings.profiles.find((p) => p.id === settings.activeProfileId) ?? settings.profiles[0];
}

/** 某个模型在模型目录里的元数据（来自预设；未知模型返回 undefined） */
export function codexModelMeta(profile: CodexProfileDto, model: string) {
  return codexPresetModel(profile.presetId, model);
}

/** 某模型支持的推理档位（供 UI 下拉与模型目录生成共用） */
export function codexModelReasoningLevels(profile: CodexProfileDto, model: string): string[] {
  const meta = codexModelMeta(profile, model);
  if (meta !== undefined && meta.reasoningLevels !== undefined && meta.reasoningLevels.length > 0) {
    return meta.reasoningLevels.slice();
  }
  return CODEX_DEFAULT_REASONING_LEVELS.slice();
}

/**
 * 实际生效的沙箱模式（供 thread/start、turn/start 下发）：
 * 「从不审批」不会向用户发起审批，若仍按 workspace-write 沙箱执行，模型被沙箱拦住时既无法越权申请审批、
 * 也跑不了本机工具；因此「从不审批 + 工作区可写」按完全权限执行（对齐 Codex 的 Full access = never + danger-full-access）。
 * 显式选择「只读」时保持只读。
 */
export function codexEffectiveSandboxMode(settings: CodexSettingsDto): string {
  if (settings.approvalPolicy === 'never' && settings.sandboxMode === 'workspace-write') {
    return 'danger-full-access';
  }
  return settings.sandboxMode;
}

/**
 * 每轮 turn/start 下发的 SandboxPolicy（显式下发，避免上一轮的 sandboxPolicy 覆盖残留到下一轮）。
 * workspace-write 允许网络访问（与 8.0 终端行为一致：pip/下载/接口调用不被拦）。
 */
export function codexSandboxPolicy(settings: CodexSettingsDto, cwd: string): Record<string, unknown> {
  const mode = codexEffectiveSandboxMode(settings);
  if (mode === 'read-only') {
    return { type: 'readOnly', networkAccess: false };
  }
  if (mode === 'danger-full-access') {
    return { type: 'dangerFullAccess' };
  }
  return {
    type: 'workspaceWrite',
    writableRoots: cwd !== '' ? [cwd] : [],
    networkAccess: true,
    excludeTmpdirEnvVar: false,
    excludeSlashTmp: false
  };
}

/** 交互模式档位与 Codex 推理强度的映射（off → none） */
export function codexEffortForInteractive(effort: string): string {
  const found = CODEX_INTERACTIVE_EFFORTS.find((e) => e.id === effort);
  return found !== undefined ? found.codex : 'low';
}

/** 工作模式推理强度：直接使用 Codex 值（兼容旧档位名 max/high/low） */
export function codexEffortForWork(effort: string): string {
  if (effort === 'none' || effort === 'off') {
    return 'none';
  }
  if (effort === 'minimal') {
    return 'minimal';
  }
  return CODEX_EFFORT_OPTIONS.some((o) => o.id === effort) ? effort : 'high';
}

// ===== 配置文件合成（写入独立 CODEX_HOME） =====

function tomlString(value: string): string {
  return JSON.stringify(value);
}

export interface CodexConfigBuildOptions {
  /** 本地 MCP 工具桥（Office Studio / run_python）地址；为空则不写 mcp_servers */
  mcpUrl?: string;
  /**
   * Windows 沙箱实现（elevated / unelevated / mxc）。不写时 Codex 0.180 在 Windows 上默认关闭沙箱，
   * workspace-write 会被静默降级成 read-only 并拒绝所有命令（blocked by policy）。仅 Windows 传入。
   */
  windowsSandbox?: string;
}

/**
 * 生成 <CODEX_HOME>/config.toml。
 *
 * 单一自定义 provider「guncat」：原生 /responses 协议 + requires_openai_auth，
 * API Key 来自同目录 auth.json 的 OPENAI_API_KEY（与 cc-switch 的第三方写法一致）。
 * 没有配置任何方案时仍然写出合法的最小配置（避免 Codex 回落到官方账号登录）。
 */
export function buildCodexConfigToml(
  settings: CodexSettingsDto,
  options: CodexConfigBuildOptions = {}
): string {
  const profile = activeCodexProfile(settings);
  const lines: string[] = [];
  lines.push('# 由 Guncat Work 自动生成（设置 → 模型与供应商）。请勿手工编辑：下次保存设置会被覆盖。');
  lines.push('model_provider = "guncat"');
  lines.push('model = ' + tomlString(profile?.model ?? ''));
  lines.push('model_reasoning_effort = ' + tomlString(codexEffortForWork(settings.reasoningEffort)));
  lines.push('model_catalog_json = "guncat-model-catalog.json"');
  lines.push('approval_policy = ' + tomlString(settings.approvalPolicy));
  if (settings.approvalPolicy === 'on-request' && settings.approvalReviewer === 'auto_review') {
    lines.push('approvals_reviewer = "auto_review"');
  }
  lines.push('sandbox_mode = ' + tomlString(settings.sandboxMode));
  lines.push('web_search = ' + tomlString(settings.webSearchMode));
  lines.push('hide_agent_reasoning = false');
  lines.push('');
  // 关闭 Codex 自带插件市场（启动时会向 CODEX_HOME/.tmp/plugins 克隆约 115MB 的官方插件仓；
  // 本应用只用本地 MCP + CODEX_HOME/skills 里的 Office 技能，技能加载不受影响）。
  lines.push('[features]');
  lines.push('plugins = false');
  lines.push('recommended_plugins = false');
  lines.push('');
  // 工作区可写沙箱：允许联网（终端里的 pip/下载/接口调用与 8.0 行为一致）
  lines.push('[sandbox_workspace_write]');
  lines.push('network_access = true');
  lines.push('');
  if (options.windowsSandbox !== undefined && options.windowsSandbox !== '') {
    lines.push('[windows]');
    lines.push('sandbox = ' + tomlString(options.windowsSandbox));
    lines.push('');
  }
  lines.push('[model_providers.guncat]');
  lines.push('name = ' + tomlString(profile?.name ?? 'Guncat'));
  lines.push('base_url = ' + tomlString(profile?.baseUrl ?? 'https://api.openai.com/v1'));
  lines.push('wire_api = "responses"');
  lines.push('requires_openai_auth = true');
  if (options.mcpUrl !== undefined && options.mcpUrl !== '') {
    lines.push('');
    lines.push('[mcp_servers.guncat]');
    lines.push('url = ' + tomlString(options.mcpUrl));
    lines.push('startup_timeout_sec = 20');
    lines.push('tool_timeout_sec = 200');
  }
  lines.push('');
  return lines.join('\n');
}

/** 生成 <CODEX_HOME>/auth.json（自定义 provider 的 API Key 入口） */
export function buildCodexAuthJson(settings: CodexSettingsDto): string {
  const profile = activeCodexProfile(settings);
  return JSON.stringify({ OPENAI_API_KEY: profile?.apiKey ?? '' }) + '\n';
}

/** 生成 <CODEX_HOME>/guncat-model-catalog.json：把当前方案的全部模型登记进 Codex 模型目录 */
export function buildCodexModelCatalog(settings: CodexSettingsDto): string {
  const profile = activeCodexProfile(settings);
  const models: Array<Record<string, unknown>> = [];
  const seen = new Set<string>();
  const ids: string[] = [];
  if (profile !== undefined) {
    for (const raw of profile.models) {
      const id = raw.trim();
      if (id !== '' && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
  }
  ids.forEach((id, index) => {
    const meta = profile !== undefined ? codexModelMeta(profile, id) : undefined;
    const entry: Record<string, unknown> = JSON.parse(JSON.stringify(CODEX_NATIVE_MODEL_TEMPLATE));
    const levels = codexModelReasoningLevels(profile as CodexProfileDto, id);
    const defaultLevel =
      meta?.defaultReasoningLevel !== undefined && levels.indexOf(meta.defaultReasoningLevel) >= 0
        ? meta.defaultReasoningLevel
        : levels.indexOf('high') >= 0
          ? 'high'
          : levels[levels.length - 1];
    const contextWindow = meta?.contextWindow ?? 262144;
    entry['slug'] = id;
    entry['display_name'] = meta?.displayName ?? id;
    entry['description'] = meta?.displayName ?? id;
    entry['priority'] = index + 1;
    entry['visibility'] = 'list';
    entry['context_window'] = contextWindow;
    entry['max_context_window'] = contextWindow;
    entry['supported_reasoning_levels'] = levels.map((effort) => ({
      effort,
      description: ''
    }));
    entry['default_reasoning_level'] = defaultLevel;
    entry['input_modalities'] =
      meta?.inputModalities !== undefined && meta.inputModalities.length > 0
        ? meta.inputModalities.slice()
        : ['text', 'image'];
    if (meta?.baseInstructions !== undefined && meta.baseInstructions.trim() !== '') {
      entry['base_instructions'] = meta.baseInstructions.trim();
    }
    models.push(entry);
  });
  return JSON.stringify({ models }, null, 2) + '\n';
}

/**
 * 生成 <CODEX_HOME>/AGENTS.md：内置引擎约定（终端优先、run_python 仅限 Office Studio）+ 全局个性化指令。
 * 内置约定始终写入（不随个人指令为空而删除）。
 */
export function buildCodexAgentsMd(settings: CodexSettingsDto): string {
  const text = settings.personalInstructions.trim();
  const lines: string[] = [];
  lines.push('# Guncat Work 引擎约定');
  lines.push('');
  lines.push('## 执行方式：终端优先');
  lines.push('- 日常任务一律使用 Codex 自带的终端（exec_command / shell）：读写文件、运行脚本与命令、数据处理、音视频处理、格式转换等都用终端完成。你的工作目录就是本会话工作区；环境变量 PYTHONPATH 已包含随包 `guncat_office`，在终端里运行 `python 脚本.py` 可直接 `import guncat_office`。');
  lines.push('- `guncat.run_python` 是旧自研引擎遗留下来的 MCP 工具，**仅用于 Office Studio 技能（docx / ppt / xlsx，通过 `import guncat_office` 生成/修改 Office 文档）**。除 Office 文档生成/修改外，不要调用 run_python——不要用它读文件、跑通用脚本、做数据分析或生成图片/视频。');
  lines.push('- 如果确需调用 `guncat.run_python`：它位于命名空间 `mcp__guncat` 下，工具名是 `run_python`，调用时必须带命名空间；若返回 `unsupported call: run_python`，不要重试，直接改用终端执行同一段 Python 脚本（PYTHONPATH 已配置好）。');
  lines.push('- 不要为了确认 MCP 工具是否存在而反复调用 list_mcp_resources / list_mcp_resource_templates；终端里能做的事直接用终端做。');
  let out = lines.join('\n') + '\n';
  if (text !== '') {
    out += '\n# Guncat Work 个性化指令（全局）\n\n' + text + '\n';
  }
  return out;
}
