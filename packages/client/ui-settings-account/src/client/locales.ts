/** Account settings copy, owned by the account feature. */
import { onboardingZh } from './locales/onboarding.ts'/** Account locale keys. */
export type AccountKey = keyof typeof zh
/** Chinese account settings copy. */
export const zh = {
  modelSignInRequired: '当前模型暂不可用，请登录后再试',
  sessionExpired: '登录信息已失效，请重新登录',
  ...onboardingZh,
  close: '关闭', addApiKey: '添加 API Key', retry: '重新登录',
  loginTitle: '开始使用', loginDescription: '登录 DeepSeek 账号，或添加 API Key，即可开始使用。你的项目和文件保存在本地。',
  browserTitle: '等待登录', browserPrompt: '没有自动打开新页面？', copyLink: '复制登录链接', copiedLink: '链接已复制', copyFailed: '复制失败',
  browserDescription: '，手动打开登录页完成登录。',
  timeoutTitle: '登录已超时', timeoutDescription: '请重新登录后继续操作。',
  failureTitle: '登录失败',
  platformFailed: '操作未完成，请重试', platformRetry: '重试',
  loading: '加载中…', backToHarness: '返回 Guncat Work',
  settings: '设置', contactUs: '意见反馈', menu: '账号菜单',
  nav: '账号与余额', signedIn: '已登录 DeepSeek', signedOut: '尚未登录',
  signIn: '登录', signOut: '退出登录',
  signOutUnknownDescription: '暂时无法确认任务状态。退出登录可能会中断使用此账号的任务，是否继续？',
  signOutDescription: '退出登录不会丢失任何数据，你仍可以登录此账号。',
  signOutRunningDescription: '当前有进程正在执行中，点击“退出登录”，将会打断进程，是否即刻退出登录？', cancel: '取消', open: '打开浏览器',
  initializing: '正在发起登录…', waiting: '请在浏览器中继续',
  completing: '正在完成登录…', expired: '登录已过期，请重试。',
  failed: '操作未完成，请重试。',
  noResponse: '操作未完成，可能是网络异常，请检查你的网络状况后重试',
  settingsSignedOutTitle: '当前未登录 Guncat Work 账号',
  settingsSignedOutDescription: '登录 Guncat Work 账号获取专属 API Key',
  signInDescription: '登录 DeepSeek 账号以开始使用',
  profileUnavailable: '账号资料暂不可用',
  balance: '充值余额', bonusBalance: '赠金余额', balanceUnavailable: '前往开放平台查看', balanceSignedOut: '登录后查看',
  accountInfo: '更多账号信息', more: '更多', usage: '查询用量', topUp: '充值',
  quotaTitle: '当前无可用余额',
  quotaDescription: '没有可用额度时，Guncat Work 无法开始新的任务，是否前往充值？或者可以稍后前往 设置 → 账号与余额 进行充值。',
  quotaTopUp: '去充值',
  greetingMorning: '早上好，带着好奇心出发吧',
  greetingCreateToday: '今天想创造什么？',
  greetingDeepDive: '开始深度求索吧',
  greetingWelcomeBack: '欢迎回来，有新想法了吗？',
  greetingEvening: '一起探索智能的边界',
  greetingLateNight: '夜深了，在想什么？',
}






