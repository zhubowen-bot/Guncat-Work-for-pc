// PythonService: run_python 工具执行后端（电脑版实现）。
//
// 与鸿蒙版的区别：鸿蒙侧是应用进程内的原生 CPython 3.12（libguncatpy.so），电脑版改为
// 调用**本机安装的系统 Python 3.10+**（node:child_process 独立子进程）：
//   * 工作目录仍是会话工作区（可指定工作区内相对 cwd），与 read_file/write_file/run_command 同一份文件；
//   * 随包 guncat_office 位于 resources/python，经 PYTHONPATH 前置注入，run_python 里直接 import；
//   * 本机第三方库（python-pptx/python-docx/openpyxl/XlsxWriter/Pillow/lxml/numpy 等）由系统 Python 环境提供，
//     缺解释器/缺库时返回可行动错误（安装/环境变量/pip 命令）；
//   * 每次调用是独立进程：无跨调用状态残留，自动清理临时脚本；超时直接终止整个进程树；
//   * 不照搬鸿蒙的设备特性（进程内内存提醒、GIL/线程队列、无 sh 等）——电脑端子进程里 subprocess/sh 均可正常使用。
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { common } from '@kit.AbilityKit';
import { Constants } from '../common/Constants';
import { AigcMark } from '../common/AigcMark';
import { SpillStore } from './SpillStore';
import { ToolExecResult, WorkFileService } from './WorkFileService';
import { resourcesDir } from '../platform/appPaths';
import { buildCleanEnv } from '../platform/shellExec';
import { resolvePython, runPythonProcess, PythonRuntime, PythonProcessOutcome } from '../platform/pythonExec';

// 单条流最多保留的字符数（防止死循环 print 吃光主进程内存）；超出部分丢弃并在结果中如实标注。
// 正常 Office/脚本输出远小于该值；超过 20000 字符的结果会完整写入工作区 .spill/。
const MAX_STREAM_CHARS: number = 4 * 1024 * 1024;
const PY_DATA_DIR: string = 'python';
const SCRATCH_DIR_NAME: string = 'guncat-py';
const AIGC_CONFIG_FILE: string = 'aigc_mark.conf';

// 常见模块名 → pip 包名（缺库时给出可直接执行的安装命令）
const PIP_PACKAGES: Record<string, string> = {
  pptx: 'python-pptx', docx: 'python-docx', openpyxl: 'openpyxl', xlsxwriter: 'XlsxWriter',
  PIL: 'Pillow', lxml: 'lxml', numpy: 'numpy', pandas: 'pandas', matplotlib: 'matplotlib',
  scipy: 'scipy', yaml: 'PyYAML', jinja2: 'Jinja2', reportlab: 'reportlab', pypdf: 'pypdf',
  fitz: 'PyMuPDF', sympy: 'sympy', requests: 'requests', bs4: 'beautifulsoup4',
  regex: 'regex', Crypto: 'pycryptodome', psutil: 'psutil', watchdog: 'watchdog',
  pytz: 'pytz', dateutil: 'python-dateutil', markdown: 'Markdown', tabulate: 'tabulate',
  tqdm: 'tqdm', qrcode: 'qrcode', xlrd: 'xlrd', fpdf: 'fpdf2', cv2: 'opencv-python'
};

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export class PythonService {
  static readonly TOOL_NAME: string = Constants.WORK_PY_TOOL_NAME;

  /** 运行期数据目录（对应鸿蒙 filesDir/python；桌面版不释放解释器，只放 aigc_mark.conf 等运行期配置） */
  static runtimeDir(context: common.UIAbilityContext): string {
    return path.join(context.filesDir, PY_DATA_DIR);
  }

  /** 「AI生成标识」开关的 Python 侧配置文件（随包 guncat_office.core.aigc_enabled 会读取） */
  static aigcMarkConfigPath(context: common.UIAbilityContext): string {
    return path.join(PythonService.runtimeDir(context), AIGC_CONFIG_FILE);
  }

  /**
   * 把总开关写入数据目录: '1' 打开 / '0' 关闭。写失败只告警, 不影响界面设置保存。
   * run_python 同时通过环境变量 GUNCAT_AIGC_MARK 传入当前值；配置文件供 run_command 里的 python3
   * 调用 guncat_office 时使用（需设置页在切换时调用本方法）。
   */
  static writeAigcMarkConfig(context: common.UIAbilityContext, enabled: boolean): void {
    try {
      const dir: string = PythonService.runtimeDir(context);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(PythonService.aigcMarkConfigPath(context), enabled ? '1' : '0', 'utf8');
    } catch (e) {
      console.warn('[PythonService] write aigc mark config failed:', errMsg(e));
    }
  }

  /** 随包 guncat_office 所在目录（<resources>/python）；资源根未初始化时返回空串 */
  static bundledPythonDir(): string {
    try {
      return path.join(resourcesDir(), PY_DATA_DIR);
    } catch {
      return '';
    }
  }

  /** 构造 python 子进程的 PYTHONPATH：随包 guncat_office → 工作区根 → 当前工作目录 → 继承的 PYTHONPATH */
  private static buildPythonPath(root: string, workDir: string): string {
    const parts: string[] = [];
    const bundled: string = PythonService.bundledPythonDir();
    if (bundled !== '') {
      parts.push(bundled);
    }
    parts.push(root);
    if (workDir !== root) {
      parts.push(workDir);
    }
    const inherited: string = (process.env.PYTHONPATH ?? '').trim();
    if (inherited !== '') {
      parts.push(inherited);
    }
    return parts.join(path.delimiter);
  }

  /**
   * 构造 python 子进程环境：复用 run_command 的白名单净化（不透传 API Key 等敏感变量），
   * 再补上 Python 必需的变量与随包 Office Studio 路径。
   */
  private static buildEnv(context: common.UIAbilityContext, root: string, workDir: string): Record<string, string> {
    const env: Record<string, string> = buildCleanEnv();
    delete env['PYTHONHOME'];
    env['PYTHONUTF8'] = '1';
    env['PYTHONIOENCODING'] = 'utf-8';
    env['PYTHONUNBUFFERED'] = '1';
    // 不让 import guncat_office / 技能脚本把 __pycache__ 写进随包只读资源目录
    env['PYTHONDONTWRITEBYTECODE'] = '1';
    env['PYTHONPATH'] = PythonService.buildPythonPath(root, workDir);
    env['GUNCAT_AIGC_MARK'] = AigcMark.isEnabled() ? '1' : '0';
    env['GUNCAT_AIGC_MARK_CONFIG'] = PythonService.aigcMarkConfigPath(context);
    return env;
  }

  /** run_python 工具入口 */
  static async run(context: common.UIAbilityContext, convId: string,
    args: Record<string, Object>): Promise<ToolExecResult> {
    // ---- 参数校验（与上游语义一致）----
    const code: string = args['code'] !== undefined ? String(args['code']) : '';
    if (code.trim() === '') {
      return PythonService.fail('缺少必填参数 code(要执行的 Python 源码)');
    }
    const codeBytes: number = Buffer.byteLength(code, 'utf8');
    const maxCodeBytes: number = Constants.WORK_PY_MAX_CODE_BYTES;
    if (codeBytes > maxCodeBytes) {
      return PythonService.fail('code 过大(' + codeBytes.toString() + ' 字节, 上限 ' + maxCodeBytes.toString() + ')');
    }
    const cwdRel: string = args['cwd'] !== undefined ? String(args['cwd']).trim() : '';
    let timeoutMs: number = Constants.WORK_PY_DEFAULT_TIMEOUT_MS;
    if (args['timeout_ms'] !== undefined) {
      const raw: number = Number(args['timeout_ms']);
      if (isFinite(raw) && raw > 0) {
        timeoutMs = Math.min(Math.floor(raw), Constants.WORK_PY_MAX_TIMEOUT_MS);
      }
    }

    // ---- 工作区 / cwd 解析（只允许工作区内相对路径；拒绝绝对路径与 .. 越界）----
    const rootRaw: string = WorkFileService.workspaceRoot(context, convId);
    let root: string = '';
    let workDir: string = '';
    try {
      const rootResolved: string = path.resolve(rootRaw);
      if (rootRaw.trim() === '') {
        return PythonService.fail('工作区根路径为空');
      }
      fs.mkdirSync(rootResolved, { recursive: true });
      root = fs.realpathSync(rootResolved);
      workDir = root;
      if (cwdRel !== '') {
        if (path.isAbsolute(cwdRel) || cwdRel.startsWith('/') || cwdRel.startsWith('\\') || /^[A-Za-z]:/.test(cwdRel) || cwdRel.indexOf('\u0000') >= 0) {
          return PythonService.fail('cwd 必须是工作区内的相对路径');
        }
        const target: string = path.resolve(root, cwdRel);
        if (target !== root && !target.startsWith(root + path.sep)) {
          return PythonService.fail('cwd 必须是工作区内的相对路径');
        }
        let targetReal: string;
        try {
          targetReal = fs.realpathSync(target);
        } catch {
          return PythonService.fail('cwd 不存在: ' + cwdRel + '（请先用已有目录或省略 cwd 使用工作区根）');
        }
        if (targetReal !== root && !targetReal.startsWith(root + path.sep)) {
          return PythonService.fail('cwd 必须是工作区内的相对路径');
        }
        if (!fs.statSync(targetReal).isDirectory()) {
          return PythonService.fail('cwd 不是目录: ' + cwdRel);
        }
        workDir = targetReal;
      }
    } catch (e) {
      return PythonService.fail('解析工作区失败: ' + errMsg(e));
    }

    // ---- 发现本机 Python（首次探测后缓存；失败给出安装/配置指引）----
    const found = await resolvePython();
    if (found.runtime === null) {
      return PythonService.fail(found.error);
    }
    const runtime: PythonRuntime = found.runtime;

    // ---- 临时脚本落盘到 appPaths.tempDir，执行结束无论成败都清理 ----
    let scriptPath: string = '';
    try {
      const scratch: string = path.join(context.tempDir, SCRATCH_DIR_NAME);
      fs.mkdirSync(scratch, { recursive: true });
      const uniq: string = Date.now().toString() + '_' + Math.floor(Math.random() * 1e9).toString();
      scriptPath = path.join(scratch, 'run_' + uniq + '.py');
      fs.writeFileSync(scriptPath, code, 'utf8');
    } catch (e) {
      return PythonService.fail('写入 Python 临时脚本失败: ' + errMsg(e));
    }

    const startedAt: number = Date.now();
    let outcome: PythonProcessOutcome;
    try {
      const env: Record<string, string> = PythonService.buildEnv(context, root, workDir);
      outcome = await runPythonProcess({
        runtime,
        scriptPath,
        cwd: workDir,
        env,
        timeoutMs,
        maxStreamChars: MAX_STREAM_CHARS
      });
    } catch (e) {
      return PythonService.fail('调用本机 Python 失败: ' + errMsg(e));
    } finally {
      try {
        fs.rmSync(scriptPath, { force: true });
      } catch {
        // 清理失败不影响结果；临时目录由应用启动时统一清理
      }
    }
    const elapsedMs: number = Date.now() - startedAt;
    if (!outcome.started) {
      return PythonService.fail('启动本机 Python 失败(' + (outcome.error !== '' ? outcome.error : '未知错误') + '): ' +
        runtime.label + '。请确认该解释器可执行；或安装 Python 3.10+ 并设置环境变量 GUNCAT_PYTHON 后重启应用。');
    }
    return PythonService.format(context, convId, runtime, outcome, elapsedMs, timeoutMs);
  }

  // ---- 结果整理：头部状态 + stdout + stderr + 错误；过长落盘 .spill/ ----
  private static format(context: common.UIAbilityContext, convId: string, runtime: PythonRuntime,
    r: PythonProcessOutcome, elapsedMs: number, timeoutMs: number): ToolExecResult {
    const rawStdout: string = r.stdout;
    const rawStderr: string = r.stderr;
    const secs: string = (elapsedMs / 1000).toFixed(2);
    let ok: boolean = false;
    let errorText: string = '';
    let stderrText: string = rawStderr.replace(/\s+$/, '');

    if (r.timedOut) {
      ok = false;
      errorText = '执行超时（上限 ' + timeoutMs.toString() + 'ms），已终止 Python 进程及其子进程。' +
        '如需更长时间可把 timeout_ms 调大（最大 ' + Constants.WORK_PY_MAX_TIMEOUT_MS.toString() + 'ms），' +
        '或把长任务拆小/落盘中间结果。';
    } else if (r.exitCode < 0 && r.signal !== '') {
      // 被外部信号终止（非工具超时）
      ok = false;
      errorText = 'Python 进程被信号 ' + r.signal + ' 终止。';
      const idx: number = rawStderr.lastIndexOf('Traceback (most recent call last):');
      if (idx >= 0) {
        stderrText = rawStderr.slice(0, idx).replace(/\s+$/, '');
        errorText = rawStderr.slice(idx).replace(/\s+$/, '') || errorText;
      }
    } else if (r.exitCode === 0) {
      ok = true;
    } else {
      // 非零退出：区分「未捕获异常/traceback」（工具失败）与「sys.exit(N)/SystemExit」（脚本主动退出，不算失败）。
      const hasTraceback: boolean = rawStderr.indexOf('Traceback (most recent call last):') >= 0;
      const trimmed: string = rawStderr.trimEnd();
      const lastLine: string = trimmed === '' ? '' : trimmed.slice(trimmed.lastIndexOf('\n') + 1);
      const excLine: boolean = /^[A-Za-z_][A-Za-z0-9_.]*(Error|Exception|Interrupt|Exit|Iteration)(?::|$)/.test(lastLine);
      const fatalPython: boolean = /^Fatal Python error:/m.test(rawStderr);
      if (hasTraceback || excLine || fatalPython) {
        ok = false;
        let idx: number = rawStderr.lastIndexOf('Traceback (most recent call last):');
        if (idx < 0) {
          // 语法错误/编译错误没有 "Traceback" 头：从最后一个 File 行开始作为错误块
          const re: RegExp = /(?:^|\n)  File "[^"]+", line \d+/g;
          let m: RegExpExecArray | null = re.exec(rawStderr);
          while (m !== null) {
            idx = m.index + (m[0].startsWith('\n') ? 1 : 0);
            m = re.exec(rawStderr);
          }
        }
        if (idx > 0) {
          stderrText = rawStderr.slice(0, idx).replace(/\s+$/, '');
          errorText = rawStderr.slice(idx).replace(/\s+$/, '');
        } else if (idx === 0) {
          stderrText = '';
          errorText = rawStderr.trimEnd();
        } else {
          stderrText = '';
          errorText = rawStderr.trimEnd();
        }
      } else {
        // 无 traceback 的非零退出：视为 SystemExit 主动退出（如 argparse --help/错误、sys.exit(2)）
        ok = true;
      }
    }

    let header: string;
    if (r.timedOut) {
      header = '[python 超时 · ' + secs + 's · 上限 ' + (timeoutMs / 1000).toFixed(0) + 's]';
    } else if (ok) {
      header = r.exitCode !== 0 ? '[python exit ' + r.exitCode.toString() + ' · ' + secs + 's]' : '[python ok · ' + secs + 's]';
    } else {
      header = '[python 失败 · ' + secs + 's]';
    }

    const parts: string[] = [header];
    let stdoutText: string = rawStdout.replace(/\s+$/, '');
    if (r.stdoutDropped > 0) {
      stdoutText += '\n...(stdout 输出过长，已丢弃末尾 ' + r.stdoutDropped.toString() + ' 字符)';
    }
    if (r.stderrDropped > 0) {
      stderrText += '\n...(stderr 输出过长，已丢弃末尾 ' + r.stderrDropped.toString() + ' 字符)';
    }
    if (stdoutText !== '') {
      parts.push(stdoutText);
    } else if (ok) {
      parts.push('(无输出)');
    }
    if (stderrText !== '') {
      parts.push('--- stderr ---');
      parts.push(stderrText);
    }
    if (!ok && errorText !== '') {
      parts.push('--- 错误 ---');
      parts.push(errorText);
    }
    // 缺库提示：把 ModuleNotFoundError 转成可直接执行的 pip 安装命令（仅桌面版增强，不改变成功路径输出）
    const depHint: string = PythonService.dependencyHint(errorText + '\n' + stderrText, runtime);
    if (depHint !== '') {
      parts.push('--- 依赖提示 ---');
      parts.push(depHint);
    }

    let body: string = parts.join('\n');
    const maxOutputChars: number = Constants.WORK_PY_MAX_OUTPUT_CHARS;
    if (body.length > maxOutputChars) {
      const spillRel: string = SpillStore.save(WorkFileService.workspaceRoot(context, convId), 'run_python', body);
      body = SpillStore.truncateWithLocator(body, spillRel);
    }
    const out: ToolExecResult = new ToolExecResult();
    out.ok = ok;
    out.timeout = r.timedOut;
    out.output = body;
    return out;
  }

  private static dependencyHint(text: string, runtime: PythonRuntime): string {
    const hints: string[] = [];
    const exe: string = runtime.executable !== '' ? runtime.executable : runtime.label;
    const quoted: string = /\s/.test(exe) ? '"' + exe + '"' : exe;
    const missing: string[] = [];
    const re: RegExp = /(?:ModuleNotFoundError|ImportError): No module named ['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null = re.exec(text);
    while (m !== null) {
      const top: string = m[1].split('.')[0];
      if (missing.indexOf(top) === -1) {
        missing.push(top);
      }
      m = re.exec(text);
    }
    if (missing.length === 0) {
      return '';
    }
    const pipNames: string[] = [];
    let guncatOfficeMissing: boolean = false;
    for (let i: number = 0; i < missing.length; i++) {
      const mod: string = missing[i];
      if (mod === 'guncat_office') {
        guncatOfficeMissing = true;
        continue;
      }
      const pkg: string = PIP_PACKAGES[mod] ?? mod;
      if (pipNames.indexOf(pkg) === -1) {
        pipNames.push(pkg);
      }
    }
    if (guncatOfficeMissing) {
      hints.push('随包 Office Studio 引擎 guncat_office 未能导入（应位于应用 resources/python/guncat_office；run_python 已把 resources/python 注入 PYTHONPATH）。' +
        '若是在 run_command 的 python3 里调用，请先把应用 resources/python 目录加入 PYTHONPATH，或改用 run_python。');
    }
    if (pipNames.length > 0) {
      hints.push('本机 Python 缺少第三方包（模块: ' + missing.filter((n: string): boolean => n !== 'guncat_office').join(', ') +
        '）。请在本机 Python 环境（与 run_python 使用的同一解释器）执行: ' + quoted + ' -m pip install ' + pipNames.join(' ') +
        ' 后重试；若无法安装，按技能里的替代方案降级（例如用标准库/旧 write_* 工具）。');
    }
    return hints.join('\n');
  }

  private static fail(message: string): ToolExecResult {
    const out: ToolExecResult = new ToolExecResult();
    out.ok = false;
    out.output = 'ERROR: ' + message;
    return out;
  }
}
