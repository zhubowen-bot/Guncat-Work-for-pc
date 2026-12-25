// DeepSeekGuidePanel: 设置 →「模型与能力」→「模型配置」右上角「配置指引」进入的五步视图。
//
// 电脑版没有独立路由页：本组件作为 SettingsPage 内部子视图渲染（保留整页浮层与返回行为）。
// 入口与文案按电脑版真实位置写：设置 → 模型与能力 → 模型配置 → 配置方案 / 接口与密钥。
// 步骤截图放在 resources/guides/deepseek/（来自鸿蒙版界面与开放平台页面），经 app:// 资源根加载；
// 其中应用内界面图保留并明确标注「界面示意，电脑版入口布局略有不同」。
import { RESOURCE_BASE } from './AgentGlyph'
import { IconArrowLeft, IconBook, IconExternalLink, IconInfo, IconLock, IconRefresh } from '../icons'

/** DeepSeek 开放平台 API keys 页面（登录后可直接管理密钥） */
export const DEEPSEEK_PLATFORM_URL = 'https://platform.deepseek.com/api_keys'

/** 随包指引图片地址：resources/guides/deepseek/<name> */
export function guideImageUrl(name: string): string {
  return `${RESOURCE_BASE}guides/deepseek/${name}`
}

/** 外部链接交给主进程用系统浏览器打开：window.ts 的 setWindowOpenHandler 已对 http/https 调 shell.openExternal */
export function openDeepSeekPlatform(): void {
  window.open(DEEPSEEK_PLATFORM_URL, '_blank', 'noopener')
}

export interface DeepSeekGuideStep {
  /** 步骤序号（01..05） */
  no: string
  title: string
  body: string
  /** resources/guides/deepseek/ 下的文件名 */
  image: string
  /** 图片说明 */
  caption: string
  /** true = 应用内界面示意（鸿蒙版截图，电脑版入口布局不同） */
  appScreenshot?: boolean
}

export const DEEPSEEK_GUIDE_STEPS: DeepSeekGuideStep[] = [
  {
    no: '01',
    title: '选择 Deepseek 方案',
    body:
      '打开「设置 > 模型与能力 > 模型配置」，在顶部「配置方案」下拉中选择内置的 Deepseek。' +
      '接入方式、Base URL 与模型已预置，通常不需要修改。',
    image: '01-select-profile.png',
    caption:
      '界面示意：在「配置方案」里选择 Deepseek。图为鸿蒙版设置界面，电脑版入口为「设置 > 模型与能力 > 模型配置」，布局略有不同。',
    appScreenshot: true
  },
  {
    no: '02',
    title: '注册或登录开放平台',
    body:
      '在浏览器打开 platform.deepseek.com，输入手机号并完成验证码登录；未注册的手机号会自动完成注册。',
    image: '02-sign-in.png',
    caption: '开放平台登录页：手机号 + 验证码，未注册会自动注册。页面可能随官网改版变化。'
  },
  {
    no: '03',
    title: '进入 API keys 页面',
    body:
      '登录后请确认账户有余额（可按平台指引先充值少量金额体验）。然后进入「API keys」页面' +
      '（电脑端通常在左侧菜单里），页面会列出已有密钥，右上角就是创建入口。',
    image: '03-api-keys.png',
    caption: 'API keys 页面：右上角是「创建 API key」入口。'
  },
  {
    no: '04',
    title: '创建并复制 API Key',
    body:
      '输入一个容易辨认的名称，点「创建」。生成后立即复制以 sk- 开头的完整密钥；' +
      '弹窗关闭后就无法再次查看。',
    image: '04-create-key.png',
    caption: '填写名称后创建，生成时复制完整密钥。'
  },
  {
    no: '05',
    title: '粘贴回应用并开始对话',
    body:
      '回到「设置 > 模型与能力 > 模型配置」，把密钥粘贴到「接口与密钥」卡片的「API Key」输入框（输入后自动保存）。' +
      '返回聊天页，确认顶栏模型胶囊已选中 Deepseek 的模型即可开始对话。',
    image: '05-paste-key.png',
    caption:
      '界面示意：把 Key 粘贴到「API Key」输入框。图为鸿蒙版设置界面，电脑版入口为「设置 > 模型与能力 > 模型配置」，布局略有不同。',
    appScreenshot: true
  }
]

/** 小提示：内容对齐上游 DeepSeekGuidePage，措辞按电脑版实际存储与入口改写 */
export const DEEPSEEK_GUIDE_NOTES: Array<{ icon: 'lock' | 'info' | 'refresh'; title: string; body: string }> = [
  {
    icon: 'lock',
    title: '密钥只显示一次',
    body: '创建后立即复制并保存。如果忘了，只能重新创建一个新的 Key。'
  },
  {
    icon: 'info',
    title: '只保存在本机',
    body:
      'API Key 只写入本机配置（有系统凭据保险库时加密保存），应用不会把它上传到其它地方；' +
      '请求会直接发往你配置的 DeepSeek 接口。不要把 Key 发给他人，也不要粘贴到不信任的网站。'
  },
  {
    icon: 'refresh',
    title: '需要更换密钥时',
    body: '重新选择 Deepseek 方案，把新的 Key 粘贴到「API Key」输入框即可覆盖旧值。'
  },
  {
    icon: 'info',
    title: '调用前确认账户可用',
    body: '开放平台可能需要完成实名认证或充值后才能调用，具体以平台页面为准。'
  }
]

export interface DeepSeekGuidePanelProps {
  onBack: () => void
}

export function DeepSeekGuidePanel({ onBack }: DeepSeekGuidePanelProps) {
  return (
    <div className="settings-guide">
      <div className="settings-guide__inner">
        <div className="settings-guide__head">
          <button
            type="button"
            className="settings-guide__back"
            title="返回模型配置"
            aria-label="返回模型配置"
            onClick={onBack}
          >
            <IconArrowLeft size={20} />
          </button>
          <h2 className="settings-guide__title">DeepSeek 配置指引</h2>
          <span className="settings-guide__badge">5 步</span>
        </div>

        <section className="settings-card settings-guide__hero">
          <div className="settings-guide__hero-main">
            <span className="settings-guide__hero-icon" aria-hidden="true">
              <IconBook size={28} />
            </span>
            <div>
              <h3>用 DeepSeek 开始对话</h3>
              <p>选好内置方案，注册开放平台并创建 API Key，再粘贴回应用即可。</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn--primary settings-guide__open"
            onClick={openDeepSeekPlatform}
          >
            <IconExternalLink size={16} />
            打开 DeepSeek 开放平台
          </button>
          <p className="settings-guide__hero-note">
            已有 API Key？直接选择 Deepseek 方案，把 Key 粘贴到「接口与密钥 {'>'} API Key」即可。
          </p>
        </section>

        <div className="settings-guide__sectionlabel">配置步骤</div>
        {DEEPSEEK_GUIDE_STEPS.map((step) => (
          <section className="settings-card settings-guide__step" key={step.no} data-step={step.no}>
            <div className="settings-guide__step-head">
              <span className="settings-guide__step-no">{step.no}</span>
              <h4>{step.title}</h4>
            </div>
            <p className="settings-guide__step-body">{step.body}</p>
            <figure className="settings-guide__figure">
              <img
                className="settings-guide__img"
                src={guideImageUrl(step.image)}
                alt={step.caption}
                loading="lazy"
              />
              <figcaption>{step.caption}</figcaption>
            </figure>
          </section>
        ))}

        <div className="settings-guide__sectionlabel">小提示</div>
        <section className="settings-card settings-guide__notes">
          {DEEPSEEK_GUIDE_NOTES.map((note) => (
            <div className="settings-guide__note" key={note.title}>
              <span className="settings-guide__note-icon" aria-hidden="true">
                {note.icon === 'lock' ? (
                  <IconLock size={18} />
                ) : note.icon === 'refresh' ? (
                  <IconRefresh size={18} />
                ) : (
                  <IconInfo size={18} />
                )}
              </span>
              <div className="settings-guide__note-copy">
                <strong>{note.title}</strong>
                <p>{note.body}</p>
              </div>
            </div>
          ))}
        </section>

        <p className="settings-guide__footnote">
          开放平台页面与账号规则由 DeepSeek 提供，截图可能随官网改版变化；应用内界面图为鸿蒙版示意，电脑版入口布局略有不同。
        </p>
      </div>
    </div>
  )
}
