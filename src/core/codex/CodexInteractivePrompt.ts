// 交互模式在 Codex 引擎下的提示词组装（9.0）。
//
// 复用旧交互模式的「界面语言契约 + 能力调度九档」资产：档位声明（tierPrime）、
// GuncatUiPrompt 的语法/组件库/丰富度/交互闭环/示例/反例、档位主体 md（resources/interactive-tier-*.md）、
// 真实数据纪律、职责与收尾全部原样使用；只把旧引擎专属的「工作区 / 可用工具」两段
// 换成 Codex 口径（shell / apply_patch / web_search / update_plan / guncat.run_python + 技能），
// 并插入一段「旧工具名 → Codex 对应」的引擎适配说明，让档位正文里提到的旧工具名仍然可执行。
import { InteractiveTier, InteractiveTiers } from '../common/InteractiveTiers';
import { InteractiveTierPrompt } from '../common/InteractiveTierPrompt';
import { InteractiveTierPrompts } from '../common/InteractiveTierPrompts';
import { GuncatUiPrompt } from '../common/GuncatUiPrompt';
import { GuncatUiLibrary } from '../common/GuncatUiLibrary';
import { PromptBuilder } from '../common/PromptBuilder';

export class CodexInteractivePrompt {
  /** Codex 引擎适配说明（紧随档位声明，优先级高于正文里的旧工具名称） */
  static engineNote(): string {
    const lines: string[] = [];
    lines.push('# 引擎适配说明（Codex CLI）');
    lines.push('- 你运行在 **Codex CLI** 引擎上。可用能力由 Codex 提供：');
    lines.push('  - `shell` / 终端命令（exec_command）：在会话工作区根目录执行本机命令（Windows 下为 PowerShell 命令，如 `Get-ChildItem` / `Get-Content` / `Select-String` / `python`）。**这是默认执行方式**：读写文件、运行脚本、数据处理、生图/合成等都用它；环境变量 `PYTHONPATH` 已包含随包 `guncat_office`，终端里 `python xxx.py` 可直接 `import guncat_office`；');
    lines.push('  - `apply_patch`（若工具列表提供）：创建或修改工作区文件；没有时直接用终端写文件；');
    lines.push('  - `web_search`：Codex 内置联网搜索（是否可用取决于设置里的联网搜索开关）；');
    lines.push('  - `update_plan`：多阶段任务清单；');
    lines.push('  - `guncat.run_python`（MCP 工具，命名空间 `mcp__guncat`）：旧自研引擎遗留的 **Office Studio 专用通道**，只用于 docx / ppt / xlsx 技能生成或修改 Office 文档；其它场景一律不要调用它，改用终端。若它返回 `unsupported call`，不要重试，直接用终端运行同一段 Python 脚本；');
    lines.push('  - Codex 技能：`docx` / `ppt` / `xlsx`（Office Studio 使用说明，需要时读取 `CODEX_HOME/skills/<id>/SKILL.md` 及同目录 `reference/` 文件）。');
    lines.push('- 正文里出现的旧工具名按下面这张表理解与替代：');
    lines.push('  - `record_search` / `todo_write` → `update_plan`，或直接把结论记在工作区文件；');
    lines.push('  - `list_files` / `read_file` / `search_files` / `glob` / `grep` → 用 shell 命令（列目录、读文件、搜索文本）或直接读取；');
    lines.push('  - `run_js` / `transform_file` / `run_python` → 用终端运行（`python` / `node`）；只有 Office Studio 文档生成才用 `guncat.run_python`；');
    lines.push('  - `web_fetch` / `local_web_search` → `web_search`（不可用时用 shell 里 curl / Invoke-WebRequest）；');
    lines.push('  - `write_file` / `edit` → `apply_patch` 或 shell 写文件；');
    lines.push('  - `write_docx` / `write_xlsx` / `write_pptx` / `write_svg` → 在终端用 `python` 调 Office Studio（`import guncat_office`），必要时才用 `guncat.run_python`；简单导出可直接写文件；');
    lines.push('  - `load_skill` / `list_skills` → Codex 已内置技能列表（docx / ppt / xlsx），需要时直接读取对应技能说明。');
    lines.push('- 工具纪律仍然以开头的档位声明为准：**默认一次回答直接给界面、不调用工具**；只有界面里的数字必须来自工作区真实数据或真实计算、或需要核实外部事实、或用户明确要导出文件时才破例使用工具。');
    return lines.join('\n');
  }

  static workspaceSection(): string {
    const lines: string[] = [];
    lines.push('# 工作区（素材区 + 产出区）');
    lines.push('- 你的 shell 工作目录 / cwd 就是本会话的工作区根目录：用户上传或已有素材在根目录，相对路径直接访问，禁止访问工作区之外的路径。');
    lines.push('- 工作区既是素材区也是产出区：可以读、可以算、可以写；产出物写新路径，不修改、不删除用户上传的原件（正文另有明确要求时按正文）。');
    lines.push('- 不要为了确认现状去反复列目录：用户消息里提到的文件才去读，且只读必要的那一段。');
    return lines.join('\n');
  }

  static toolsSection(tier: InteractiveTier): string {
    const lines: string[] = [];
    lines.push('# 可用工具（Codex 引擎口径）');
    lines.push('默认一个都不用。只有四类场景才允许破例：读工作区素材 / 算真实数字 / 核实外部事实 / 用户明确要导出文件。');
    lines.push('- 读素材：shell 命令（Get-ChildItem / Get-Content / Select-String 等）或直接读文件；');
    lines.push('- 算真实数字：终端里的 `python`（本机 Python，随包 guncat_office 已注入 PYTHONPATH）；');
    lines.push('- 核实外部事实：`web_search`（Codex 内置联网搜索；设置里关闭时不可用）；');
    lines.push('- 出文件（用户明确要求时）：在终端用 `python` 调 Office Studio（docx / ppt / xlsx 技能有说明）；只有 Office Studio 文档生成才可用 `guncat.run_python`，其它文件用 apply_patch 或终端写。');
    if (tier.extraTools.length > 0) {
      const mapped: string[] = [];
      for (const name of tier.extraTools) {
        if (name === 'record_search') {
          mapped.push('检索留痕 → 把检索结论与来源记在工作区文件或更新计划中');
        } else if (name === 'todo_write') {
          mapped.push('多阶段清单 → `update_plan`');
        } else {
          mapped.push('`' + name + '`');
        }
      }
      lines.push('本档位在基础能力之外还建议使用：' + mapped.join('；') + '。');
    }
    lines.push('不要调用清单之外的工具，也不要假设旧聊天引擎里的平台工具存在。');
    return lines.join('\n');
  }

  /** 某档位的完整系统指令（写入 Codex thread 的 developerInstructions） */
  static assemble(tierId: string): string {
    let tier: InteractiveTier = InteractiveTiers.byId(tierId);
    const lite: boolean = tier.id === InteractiveTiers.LITE_ID;
    let body: string = InteractiveTierPrompts.body(tier.id);
    // 非轻简档缺主体文件时回退轻简档，避免交付一个没有业务主体的空壳档位
    if (!lite && body.trim() === '') {
      tier = InteractiveTiers.byId(InteractiveTiers.DEFAULT_ID);
      body = '';
    }
    const isLite: boolean = tier.id === InteractiveTiers.LITE_ID;
    const parts: string[] = [];
    parts.push(InteractiveTierPrompt.tierPrime(tier));
    parts.push(CodexInteractivePrompt.engineNote());
    parts.push(GuncatUiPrompt.PREAMBLE);
    parts.push(GuncatUiPrompt.SYNTAX);
    parts.push(GuncatUiLibrary.promptSection());
    parts.push(GuncatUiPrompt.richnessForTier(!isLite));
    parts.push(GuncatUiPrompt.INTERACTION);
    parts.push(GuncatUiPrompt.STREAMING);
    parts.push(GuncatUiPrompt.EXAMPLES);
    parts.push(GuncatUiPrompt.ANTI_PATTERNS);
    if (!isLite && body.trim() !== '') {
      parts.push(body);
    }
    parts.push(CodexInteractivePrompt.workspaceSection());
    parts.push(CodexInteractivePrompt.toolsSection(tier));
    parts.push(PromptBuilder.interactiveTruth());
    parts.push(InteractiveTierPrompt.closing(tier));
    parts.push(InteractiveTierPrompt.duty(tier));
    return parts.filter((p) => p !== '').join('\n\n');
  }
}
