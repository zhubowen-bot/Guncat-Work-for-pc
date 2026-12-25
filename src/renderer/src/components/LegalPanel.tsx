// LegalPanel: 设置 →「系统」→「合规与许可」的只读页面。
//
// 版式按电脑版设置页来：一段只读提示 + 两张说明卡（AI 生成内容标识 / 第三方组件与许可），
// Markdown 正文复用项目现有 Markdown 组件；第三方许可分组用轻量表格呈现，便于扫读。
// 不复制鸿蒙 LegalPage 的卡片配色与系统图标版式。
import {
  LEGAL_DOCS,
  LEGAL_LICENSE_GROUPS,
  LEGAL_UPDATED,
  type LegalLicenseGroup
} from '@core/common/LegalDocuments'
import { Markdown } from './Markdown'
import { IconInfo } from '../icons'

function LicenseGroupTable({ group }: { group: LegalLicenseGroup }) {
  return (
    <div className="settings-legal__group">
      <h4>{group.title}</h4>
      <p className="settings-legal__group-note">{group.note}</p>
      <div className="settings-legal__table" role="table" aria-label={group.title}>
        <div className="settings-legal__row settings-legal__row--head" role="row">
          <span role="columnheader">组件</span>
          <span role="columnheader">许可证</span>
          <span role="columnheader">用途与说明</span>
        </div>
        {group.rows.map((row) => (
          <div className="settings-legal__row" role="row" key={row.component}>
            <span className="settings-legal__component" role="cell">
              {row.component}
            </span>
            <span className="settings-legal__license" role="cell">
              {row.license}
            </span>
            <span className="settings-legal__usage" role="cell">
              {row.usage}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function LegalPanel() {
  return (
    <div className="settings-legal">
      <div className="settings-legal__meta">
        <span className="settings-legal__meta-icon" aria-hidden="true">
          <IconInfo size={16} />
        </span>
        <p>
          {`以下为只读说明，更新于 ${LEGAL_UPDATED}。只包含 AI 生成内容标识说明与第三方组件许可，不构成隐私政策、用户协议或未成年人保护条款。`}
        </p>
      </div>

      {LEGAL_DOCS.map((doc) => (
        <section className="settings-card settings-legal__doc" key={doc.id} data-doc={doc.id}>
          <div className="settings-card__head">
            <h3 className="settings-card__title">{doc.title}</h3>
            <p className="settings-card__desc">{doc.summary}</p>
          </div>
          <div className="settings-card__body">
            <div className="msg__body settings-md settings-legal__markdown">
              <Markdown text={doc.body} />
            </div>
            {doc.id === 'thirdparty' ? (
              <div className="settings-legal__groups">
                {LEGAL_LICENSE_GROUPS.map((group) => (
                  <LicenseGroupTable group={group} key={group.title} />
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ))}
    </div>
  )
}
