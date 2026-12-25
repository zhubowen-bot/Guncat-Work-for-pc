// 交互模式「一句话总结」的兜底逻辑 —— 纯逻辑, 无 ArkUI/DOM 依赖。
//
// 正常路径: 模型按提示词在 root Card 最后一个位置写 `Summary("...")`, 由渲染器就地渲染。
// 兜底路径: 模型漏写 Summary(或输出被截断、还没来得及写)时, 从界面里已有的正文/提示条/标题
// 取第一句显示为总结条 —— 不编造新内容, 只保证「每份完成的回答下面都有一条总结」不落空。
// 对应上游 GuncatUiView.ets 的 hasSummaryElement / fallbackSummary / collectSummaryText / firstSentence。
import { UiElement, UiNode } from './GuncatUiLang';

export class GuncatUiSummary {
  // 与上游一致的遍历深度上限, 防止异常/超深程序拖慢摘要扫描
  static readonly MAX_DEPTH: number = 12;
  // 兜底摘要的最大长度(含省略号), 与上游 firstSentence 一致
  static readonly MAX_CHARS: number = 56;

  static readonly LABEL: string = '一句话总结';

  // 是否已经存在一条非空的 Summary。存在时不再追加兜底(正常 Summary 只显示一次)。
  static hasSummaryElement(el: UiElement | null, depth: number = 0): boolean {
    if (el === null || depth > GuncatUiSummary.MAX_DEPTH) {
      return false;
    }
    if (el.type === 'Summary' && UiNode.str(el, 'text', '').trim() !== '') {
      return true;
    }
    let keys: string[] = Object.keys(el.props);
    for (let i: number = 0; i < keys.length; i++) {
      let v: Object = el.props[keys[i]];
      if (v instanceof UiElement) {
        if (GuncatUiSummary.hasSummaryElement(v as UiElement, depth + 1)) {
          return true;
        }
      } else if (v instanceof Array) {
        let arr: Object[] = v as Object[];
        for (let j: number = 0; j < arr.length; j++) {
          if (arr[j] instanceof UiElement &&
            GuncatUiSummary.hasSummaryElement(arr[j] as UiElement, depth + 1)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  // 按界面顺序取第一段可当总结的原文: prose=true 取 TextContent / Callout / TextCallout, false 取 CardHeader 标题。
  static collectSummaryText(el: UiElement | null, out: string[], depth: number, prose: boolean): void {
    if (el === null || depth > GuncatUiSummary.MAX_DEPTH || out.length > 0) {
      return;
    }
    if (prose) {
      if (el.type === 'TextContent') {
        let text: string = UiNode.str(el, 'text', '').trim();
        if (text !== '') {
          out.push(text);
          return;
        }
      } else if (el.type === 'Callout' || el.type === 'TextCallout') {
        let desc: string = UiNode.str(el, 'description', '').trim();
        if (desc === '') {
          desc = UiNode.str(el, 'title', '').trim();
        }
        if (desc !== '') {
          out.push(desc);
          return;
        }
      }
    } else if (el.type === 'CardHeader') {
      let title: string = UiNode.str(el, 'title', '').trim();
      if (title !== '') {
        out.push(title);
        return;
      }
    }
    let keys: string[] = Object.keys(el.props);
    for (let i: number = 0; i < keys.length; i++) {
      let v: Object = el.props[keys[i]];
      if (v instanceof UiElement) {
        GuncatUiSummary.collectSummaryText(v as UiElement, out, depth + 1, prose);
      } else if (v instanceof Array) {
        let arr: Object[] = v as Object[];
        for (let j: number = 0; j < arr.length; j++) {
          if (arr[j] instanceof UiElement) {
            GuncatUiSummary.collectSummaryText(arr[j] as UiElement, out, depth + 1, prose);
          }
        }
      }
    }
  }

  // 兜底摘要: 有 Summary(非空) => ''; 否则取第一段正文/提示条, 再否则取第一个 CardHeader 标题; 都没有 => ''。
  // 返回 '' 表示不渲染兜底条(纯文本/空界面/没有可摘录的原文时, 不强行生成)。
  static fallbackSummary(root: UiElement | null): string {
    if (root === null) {
      return '';
    }
    if (GuncatUiSummary.hasSummaryElement(root, 0)) {
      return '';
    }
    let prose: string[] = [];
    GuncatUiSummary.collectSummaryText(root, prose, 0, true);
    if (prose.length > 0) {
      return GuncatUiSummary.firstSentence(prose[0]);
    }
    let titles: string[] = [];
    GuncatUiSummary.collectSummaryText(root, titles, 0, false);
    return titles.length > 0 ? GuncatUiSummary.firstSentence(titles[0]) : '';
  }

  // 取首句并压成单行: 去掉行内 Markdown 记号(粗体/行内代码), 句末标点处截断, 超长补省略号。
  // 与上游逐条对齐: 句末标点含 。！？；; ; 不在英文句点处截断; 合并空白; 上限 56 字符。
  static firstSentence(raw: string): string {
    let s: string = raw.replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();
    if (s === '') {
      return '';
    }
    let end: number = -1;
    for (let i: number = 0; i < s.length; i++) {
      let ch: string = s.charAt(i);
      if (ch === '。' || ch === '！' || ch === '？' || ch === '；' || ch === ';') {
        end = i;
        break;
      }
    }
    if (end >= 0) {
      s = s.substring(0, end + 1);
    }
    if (s.length > GuncatUiSummary.MAX_CHARS) {
      s = s.substring(0, GuncatUiSummary.MAX_CHARS - 1) + '…';
    }
    return s;
  }
}
