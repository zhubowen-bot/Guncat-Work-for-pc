// LLMProtocol: 三协议统一元数据与端点解析(纯逻辑, 无 HarmonyOS 依赖)
// 单一事实源: provider → 协议 → 请求端点, 供 AgentLoopService/ChatService 共用。
import { Constants } from './Constants';

export class LLMProtocol {
  static readonly COMPLETIONS: string = 'completions';
  static readonly RESPONSES: string = 'responses';
  static readonly ANTHROPIC: string = 'anthropic';

  // provider 字符串 → 协议: openai-responses→responses, anthropic-messages→anthropic, 其余→completions
  static pick(provider: string): string {
    if (provider === 'openai-responses') {
      return LLMProtocol.RESPONSES;
    }
    if (provider === 'anthropic-messages') {
      return LLMProtocol.ANTHROPIC;
    }
    return LLMProtocol.COMPLETIONS;
  }

  // 由 Base URL 推导最终请求端点(三协议共用)。
  // autoSuffix=false 时严格使用用户填写的地址(仅去首尾空白), 不做任何协议路径补全——
  // 用于非标准路径的自建网关/代理; 开启时按协议补全标准路径。
  static resolveEndpoint(baseUrl: string, protocol: string, autoSuffix: boolean): string {
    if (!autoSuffix) {
      return baseUrl.trim();
    }
    let base: string = baseUrl.replace(/\/+$/, '');
    if (protocol === LLMProtocol.RESPONSES) {
      return base + Constants.RESPONSES_PATH;
    }
    if (protocol === LLMProtocol.ANTHROPIC) {
      if (base.endsWith('/v1') || base.endsWith('/anthropic/v1')) {
        return base + Constants.MESSAGES_PATH;
      }
      if (base === 'https://api.deepseek.com' || base === 'http://api.deepseek.com') {
        // 兼容用户直接填 DeepSeek 主域名时自动切到 Anthropic 兼容端点
        return base + Constants.ANTHROPIC_DEEPSEEK_MESSAGES_PATH;
      }
      return base + Constants.ANTHROPIC_V1_MESSAGES_PATH;
    }
    return base + Constants.CHAT_COMPLETIONS_PATH;
  }

  // 是否官方 Anthropic 端点: 官方会严格校验 thinking 块签名, 无签名的历史思考块会被拒绝;
  // 兼容端点(DeepSeek / Opencode 等)接受无签名 thinking 块。
  static isOfficialAnthropic(baseUrl: string): boolean {
    return baseUrl.toLowerCase().indexOf('api.anthropic.com') >= 0;
  }

  // 是否官方 OpenAI 端点: Responses 协议里官方要求 reasoning item 带 id / encrypted_content,
  // 明文 reasoning item(只有 content)会被拒绝; 兼容端点(DeepSeek 等)支持明文 content。
  static isOfficialOpenAI(baseUrl: string): boolean {
    return baseUrl.toLowerCase().indexOf('api.openai.com') >= 0;
  }

  // DeepSeek 官方端点支持 Files API(OpenAI 兼容 /files 与 Anthropic 兼容 /anthropic/v1/files)。
  // 只对官方域名启用图片上传: 其他服务商/自建网关不保证支持 file_id 图片引用,
  // 盲目尝试只会白白多一次失败请求, 这些端点仍走 base64 内联。
  static supportsFilesApi(baseUrl: string): boolean {
    let trimmed: string = baseUrl.trim().toLowerCase();
    let match: RegExpMatchArray | null = trimmed.match(/^https?:\/\/([^\/?#:]+)/);
    if (match === null) {
      return false;
    }
    let host: string = match[1];
    return host === 'deepseek.com' || host.endsWith('.deepseek.com');
  }

  static displayName(protocol: string): string {
    if (protocol === LLMProtocol.RESPONSES) {
      return 'OpenAI Responses';
    }
    if (protocol === LLMProtocol.ANTHROPIC) {
      return 'Anthropic Messages';
    }
    return 'OpenAI Chat Completions';
  }
}
