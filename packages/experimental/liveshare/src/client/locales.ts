import type { Translate } from '@deepseek-ai/dsh-client-ui-slots/client'

/** Locale namespace owned by the Liveshare owner-side browser plugin. */
export const NS = 'liveshare'

/** Simplified-Chinese Liveshare owner copy. */
export const zh = {
  'header.action': '分享',
  'inputOrigin.sharedSession': '来自会话分享【{subjectId}】',
  'dialog.title': '分享会话',
  'dialog.done': '完成',
  'dialog.shareLink': '分享链接',
  'dialog.sessionMode': '会话权限',
  'dialog.sessionMode.view': '仅可查看',
  'dialog.sessionMode.write': '工作区内修改',
  'dialog.sessionMode.hint.view': '仅可查看：观看者可以读取工作区内的文件与会话记录，也能向这个会话发消息；所有工具都在只读沙箱中运行，不能写文件。',
  'dialog.sessionMode.hint.write': '工作区内修改：观看者在可写沙箱里工作——可以在工作区内修改文件，写入受可写上限约束；工作区之外的读写都会被拒绝，你的全局设置、凭据与其它会话仍不开放。',
  'dialog.ptcSandboxWarning': '注意：LiveShare 的 PTC 沙箱尚不完善——被分享者可能通过 run_code 读写分享工作区之外的文件，请只分享给可信任的人。',
  'dialog.allowsFork': '允许观看者分叉会话',
  'dialog.allowsForkHint': '观看者分叉出的会话与源会话权限相同。',
  'dialog.sessionMode.notGranted': '此 Harness 未回读会话权限：所有者端版本过旧时请先升级，再重新创建分享。',
  'dialog.permissions': '分享权限',
  'dialog.permissions.save': '保存修改',
  'dialog.permissions.saving': '保存中…',
  'dialog.permissions.saved': '已保存分享权限与插件端点。',
  'dialog.permissions.failed': '分享权限未保存，请重试。',
  'dialog.permissions.partial': '会话权限已更新，但插件端点未保存，请重试。',
  'dialog.permissions.modeUnsupported': '此 Harness 未回读会话权限，不能在这里修改。',
  'dialog.permissions.unsaved': '有未保存的改动。',
  'dialog.permissions.discard': '有未保存的改动；再次点击「完成」将丢弃它们。',
  'dialog.capabilities': '插件端点',
  'dialog.capabilities.global': '插件权限',
  'dialog.capabilities.global.none': '拒绝全部',
  'dialog.capabilities.global.all': '允许全部',
  'dialog.capabilities.global.custom': '自定义',
  'dialog.capabilities.tier.none': '不可用',
  'dialog.capabilities.tier.all': '全部方法',
  'dialog.capabilities.partial': '部分',
  'dialog.capabilities.empty': '当前没有插件声明可分享端点。',
  'dialog.capabilities.createFailed': '分享已创建，但插件端点未保存；请到分享权限中重试。',
  'dialog.linkHelp': '关闭此面板不会停止分享。',
  'dialog.copyFailed': '未能复制链接。请选中分享链接后手动复制。',
  'dialog.diagnostics': '连接诊断',
  'dialog.accessUnavailable': '此分享的访问范围详情暂不可用，已有权限不变。',
  'dialog.selectedCount': '分享服务已确认 {count} 位所选人员。',
  'dialog.deploymentAccess': '部署还配置了 {count} 个可访问身份；访问范围不只由此处选择决定。',
  'dialog.selectedRetired': '这是旧版“指定同事可看”的分享：范围保持不变，新建分享只能选择上面两种方式。',
  'dialog.description': '创建一个只读 Liveshare 链接：{title}',
  'dialog.relay': '分享服务地址',

  'dialog.relaySaved': '已保存，新的分享将使用该地址。',
  'dialog.relayInvalid': '请输入以 http:// 或 https:// 开头的完整地址。',
  'dialog.relayCurrent': '当前生效地址',
  'dialog.relayUnset': '未设置地址',
  'dialog.relaySource.unset': '未设置',
  'dialog.relaySource.saved': '已保存地址',
  'dialog.relayVerified': '已在该地址验证',
  'dialog.relayUnverified': '该地址未验证',
  'dialog.relayReverify': '地址已更换，请在新地址重新登录。',
  'dialog.relayUnsavedHint': '这个地址尚未保存；保存后才会生效。',
  'dialog.identity.expired': '登录已过期，请重新登录后再创建分享。',
  'dialog.identity.unverified': '尚未登录，无法创建分享。',
  'dialog.identity.relayChanged': '当前登录属于另一个 Relay 地址，请在本地址重新登录。',
  'dialog.identity.unknown': '登录状态暂时不可用，请稍后重试；登录前不会创建分享。',
  'dialog.identity.retry': '重试',
  'dialog.identity.verify': '登录',
  'dialog.identity.reverify': '重新登录',
  'dialog.identity.verifyBlocked': '请先保存地址并确认可连接，再登录。',
  'dialog.identity.loginOpening': '正在发起登录…',
  'dialog.identity.loginWaiting': '请在打开的浏览器中完成登录。',
  'dialog.identity.loginDone': '登录已完成，正在读取状态。',
  'dialog.identity.loginExpired': '这次登录已过期，请重新发起。',
  'dialog.identity.loginMismatch': '登录回答不属于本次请求，已忽略。',
  'dialog.identity.loginReplayed': '这次登录已被使用过，请重新发起。',
  'dialog.identity.loginUnavailable': '无法发起登录：Relay 不可用或该地址尚不支持。',
  'dialog.identity.loginLink': '登录链接',
  'dialog.identity.loginManual': '可以在任意浏览器中打开上面的链接完成登录；登录结果会自动回到 DeepSeek Harness。',
  'dialog.identity.loginFailed': '登录未完成，请重试。',
  'dialog.identity.expires': '有效期至 {time}',
  'dialog.identity.renewed': '已在有效授权内自动续期。',
  'dialog.identity.relayUnsupported': '当前 Relay 地址还不支持身份认证，请先升级 Relay 后再创建分享；不会创建匿名分享。',
  'dialog.expiry': '有效期',
  'dialog.expiry.never': '永不过期',
  'dialog.expiry.hour': '1 小时',
  'dialog.expiry.day': '24 小时',
  'dialog.expiry.week': '7 天',
  'dialog.expiry.until': '至 {time}',
  'dialog.linkSharing': '链接分享',
  'dialog.help': '只分享这个会话；对方能做什么由“会话权限”决定，随时可以在“管理分享”里停止。',
  'dialog.mode.open': '组织内任何持链接的人可查看',
  'dialog.mode.selected': '指定同事可看',
  'dialog.expiry.clear': '改为永不过期',
  'dialog.create': '创建分享',
  'dialog.creating': '创建中…',
  'dialog.cancel': '取消',
  'dialog.copy': '复制链接',
  'dialog.copied': '已复制',
  'dialog.manage': '管理分享',
  'dialog.hostUnavailable': '无法连接 DSH Liveshare 分享服务。',
  'dialog.testing': '正在连接分享服务…',
  'dialog.testOk': 'Relay 连接正常',
  'dialog.testWarn': 'Relay HTTP 可访问，但注册未完成（服务端未给出原因）；仍可创建，网关会自动重试。',
  'dialog.testFail': 'Relay 连接失败（服务端未给出原因）。',

  'dialog.addressHint': '请先保存分享服务地址。',

  'dialog.connectivityChecking': '正在测试分享服务地址连通性…',

  'dialog.permissionChecking': '正在校验本机能否在该地址发布分享…',
  'dialog.permissionOk': '已登录，本机可以发布分享。',
  'dialog.permissionPending': '需要先校验权限，才能创建分享。',
  'dialog.permissionFailed': '权限校验未完成（Host 未给出原因）。',
  'dialog.outgoing': '我分享出去的会话',
  'dialog.noOutgoing': '还没有分享出去的会话',
  'dialog.share.online': '在线',
  'dialog.share.offline': '离线',
  'dialog.open': '打开',
  'dialog.stop': '停止分享',
  'dialog.stopFailed': '停止分享失败，请稍后重试。',
  'dialog.ownerStateHeld': '分享状态由另一个 DSH 进程持有；请在那个进程里管理分享，或先退出它。',
  'manage.title': '分享管理',
  'manage.open': '管理',
  'manage.reconnect': '立即重连',
  'manage.reconnecting': '正在重连…',
  'manage.reconnectStopped': '自动重连已停止',
  'manage.reconnectFailed': '无法重新连接，请重试',
  'manage.cancelShare': '取消分享',
  'manage.description': '查看每个分享的在线状态与访问范围。',
  'manage.stop.title': '停止分享？',
  'manage.stop.description': '已发布的链接会立即失效，正在查看的人将无法继续访问。',
  'manage.stop.acknowledge': '我明白已发布的链接会立即失效',
  'manage.identityExpired': '登录凭据已过期：只影响新建分享。下列已发布分享不受影响，链接仍可复制、仍可管理。',
  'manage.loading': '正在加载分享…',
  'manage.empty': '还没有分享出去的会话。',
  'manage.unavailable': '无法获取分享列表，显示的是最后一次已知状态。',
  'manage.refresh': '重新加载',
  'manage.history': '历史记录',
  'manage.historyLoading': '正在加载历史记录…',
  'manage.historyFailed': '历史记录读取失败，请重试。',
  'manage.expiresAt': '{time} 过期',
  'manage.expiredAt': '已于 {time} 过期',
  'manage.sessionMode': '会话权限',
  'manage.sessionModeSwitch': '设置「{title}」的会话权限',
  'manage.allowsForkSwitch': '设置「{title}」是否允许观看者分叉会话',
  'manage.sessionModeUnsupported': '此 Harness 未回读会话权限，无法在这里设置。',
  'manage.sessionModeFailed': '会话权限未保存，请重试。',
  'manage.capabilities': '插件端点',
  'manage.audit.shareCreate': '创建分享',
  'manage.audit.accessRequest': '收到查看申请',
  'manage.audit.accessApproved': '审批通过',
  'manage.audit.accessGrant': '授予查看权限',
  'manage.audit.accessRevoke': '撤销查看权限',
  'manage.audit.shareStop': '停止分享',
  'manage.done': '完成',
  'viewer.title': 'Liveshare 只读会话',
  'viewer.pluginUnsupported': '插件 {plugin} 未适配当前分享，部分功能不可用。',
  'viewer.dismiss': '关闭',
  'viewer.sharedBy': '由 {owner} 分享 · {title}',
  'viewer.readonlyNote': '仅可查看：可以驱动这个会话，但只能在工作区内读取文件，不能修改内容。',
  'viewer.driveUnavailableNote': '这个共享会话当前无法发送消息；请刷新页面重试，若持续失败请联系分享者',
  'viewer.model.title': '这个会话正在使用的模型，由分享者决定',
  'viewer.model.locked': '观看者不能切换模型',
  'viewer.permission.title': '这份分享的会话权限，由分享者决定',
  'viewer.permission.locked': '观看者不能自行更改',
  'viewer.permission.unconfirmed': '尚未确认',
  'viewer.transcriptLabel': '会话内容（只读）',
  'viewer.role.user': '用户',
  'viewer.role.assistant': '助手',
  'viewer.role.tool': '工具',
  'viewer.loading': '正在连接会话…',
  'viewer.empty': '这个会话还没有可显示的内容。',
  'viewer.reconnecting': '连接中断，正在重试…',
  'viewer.offline': '分享暂时离线，稍后会自动重连。',
  'viewer.retry': '立即重试',
  'viewer.expired': '该分享已过期，不再提供访问。请联系分享者重新分享。',
  'viewer.revoked': '分享者已停止或撤销你的访问。',
  'viewer.reauthenticate': '登录状态已失效，请重新登录。',
  'viewer.reauthenticateAction': '重新登录',
  'viewer.status.connecting': '正在连接分享…',
  'viewer.status.invalid': '链接无效，或这条分享已被删除。',
  'viewer.status.invalidHint': '请检查链接是否完整；也可以找分享者要一条新链接。',
  'viewer.status.offline': '分享者当前不在线，会自动重连。',
  'viewer.status.offlineHint': '稍等片刻或点「重试」；长时间仍然离线请联系分享者。',
  'viewer.status.stopped': '分享者已停止这条分享。',
  'viewer.status.stoppedHint': '如需继续访问，请联系分享者重新开启。',
  'viewer.status.expired': '这条分享已过期。',
  'viewer.status.expiredHint': '请联系分享者重新分享。',
  'viewer.status.reauthenticate': '登录已过期。',
  'viewer.status.unavailable': '服务暂时不可用，正在重试。',
  'viewer.status.unavailableHint': '请稍后重试；持续不可用请联系分享者或稍后再来。',
  'viewer.action.reload': '刷新',
  'viewer.action.retry': '重试',
  'viewer.action.signIn': '重新登录',
  'viewer.action.directory': '回到分享列表',
  'viewer.expiresAt': '有效期至 {time}',
  'viewer.picker.ownerUnknown': '未知分享者',
  'viewer.picker.version': 'DSH',
  'viewer.picker.groupCount': '{count} 个分享',
  'viewer.picker.online': '在线',
  'viewer.picker.offline': '离线',
  'viewer.picker.subjectLabel': '主体 …{label}',
  'viewer.picker.historical': '历史未验证',
  'viewer.picker.historicalNote': '这些分享创建于身份验证之前，访问范围保持不变。',
  'viewer.brand': 'LiveShare',
  'viewer.home': '回到 LiveShare 首页',
  'viewer.sharedByShort': '由 {owner} 分享',
  'viewer.relayVersion': 'relay {release}',
  'viewer.refused': 'liveshare：{subject} 被拒绝（{status}）',
  'viewer.relayAnswered': 'liveshare：中继返回 {status}',
  'viewer.relaySilent': 'liveshare：中继未对 {subject} 返回内容',
  'viewer.unreachable': 'liveshare：{subject} 未能送达中继，正在重试',
  'viewer.noAnswer': '无应答',
  'viewer.row.fork': '分叉会话',
  'viewer.row.forkSource': '来自「{title}」的分支',
  'viewer.row.branchRefused': '未能完成分支：{reason}',
  'viewer.reason.fork-not-permitted': '分享者未允许分支此会话',
  'viewer.reason.fork-not-implemented': '此部署尚不支持分支',
  'viewer.reason.write-not-implemented': '此部署尚不支持写入',
  'viewer.reason.share-not-found': '该分享已不存在',
  'viewer.reason.share-stopped': '分享已停止',
  'viewer.reason.share-expired': '分享已过期',
  'viewer.reason.source-session-mismatch': '分支请求指向的会话不是该分享的会话',
  'viewer.reason.fork-operation-conflict': '这次分支请求指定的前缀与之前那次不同，未再新建会话',
  'viewer.reason.fork-enforcement-failed': '分支会话已创建，但沙箱限制安装失败，无法使用',
  'viewer.reason.mode-view': '分享者已把此分享改为仅可查看',
  'viewer.reason.unconfirmed': '无法确认该分享的当前状态，确认前保持只读',
  'viewer.reason.fork-viewer-unknown': '中继未确认你的身份，无法完成分支',
  'viewer.reason.fork-unknown-child': '此会话不是分享产生的分支',
  'viewer.reason.fork-viewer-mismatch': '该分支属于其他观看者',
  'viewer.reason.fork-source-revoked': '该分支来源的分享已不可用',
  'viewer.reason.fork-ceiling-uninstalled': '此 Host 尚未安装只读执行上限',
  'viewer.reason.fork-prepare-failed': 'Host 未能准备好此分支，本次操作没有执行',
  'viewer.reason.share-not-writable': '分享者已不允许写入此会话',
  'viewer.reason.source-write-unavailable': '此 Host 尚未完成共享会话的执行限制，因此暂时无法驱动它；请稍后重试，若持续失败请联系分享者',
  'viewer.reason.prompt-identity-missing': '这次发送没有可供署名的请求标识，Host 没有执行',
  'viewer.reason.viewer-not-authorized': '你的账号已无权访问该分享',
  'viewer.reason.liveshare/read-only': '这个会话不在你持有的分享范围内，未写入',
} as const

/** Stable locale keys consumed by the share dialog and the viewer surfaces. */
export type LiveshareKey = keyof typeof zh

/**
 * Translate one dictionary key in the active language.
 *
 * The viewer surfaces read their copy through the client locale seat — the same dictionary the owner's
 * own dialogs register — so a reader's chosen language, not the browser alone, decides what the page
 * states. Passing the seat explicitly keeps every helper below independent of where it is rendered.
 */
export type ViewerTranslate = Translate<LiveshareKey>

/**
 * Copy for one stable reason code the owner host or the Relay closed an ability with.
 *
 * The Relay's capability answer carries one of its own stable codes — `fork-not-permitted`,
 * `share-stopped`, `share-expired`, `viewer-not-authorized` — and a code this build does not know is
 * stated as the code itself: the page never invents copy for a reason it was not told, and never
 * hides one it was.
 * @param t - Translate seat bound to this package's namespace.
 * @param code - Stable reason code carried by the share's abilities.
 * @returns The localized reason.
 */
export function viewerReasonText(t: ViewerTranslate, code: string): string {
  const key = `viewer.reason.${code}`
  return Object.hasOwn(zh, key) ? t(key as LiveshareKey) : code
}

/**
 * What this page states for one refusal it knows, and nothing for one it does not.
 *
 * The reason is this page's own words for the stable code, with that code beside it so a reader can
 * quote what was refused. The code is the whole of what this page can vouch for: the Host's own
 * message for a refusal is composed from whatever its service raised, and may name a path, a
 * credential, or another reader's Session, so this page never states any of it — a reason a reader has
 * to read the Host's own words for is the owner's to look up, not this page's to spread. A code this
 * build does not know stays unstated here, and the surface then keeps the Host's message with its code.
 * @param t - Translate seat bound to this package's namespace.
 * @param code - Stable code carried by the refusal.
 * @returns The stated refusal, or undefined when this page does not know that code.
 */
export function viewerRefusalText(t: ViewerTranslate, code: string): string | undefined {
  if (!Object.hasOwn(zh, `viewer.reason.${code}`)) return undefined
  return `${viewerReasonText(t, code)} (${code})`
}
