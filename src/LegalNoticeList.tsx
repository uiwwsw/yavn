import type { LegalNotice } from './types';
import { t } from './uiLanguage';

export function LegalNoticeList({
  notices,
  className = '',
  linkTabIndex,
}: {
  notices: LegalNotice[];
  className?: string;
  linkTabIndex?: number;
}) {
  if (notices.length === 0) {
    return null;
  }

  return (
    <div className={['legal-notice-list', className].filter(Boolean).join(' ')} aria-label={t("법적 고지")}>
      {notices.map((notice) => (
        <section className="legal-notice" key={notice.id}>
          {/* The heading is a label, not the notice: translate the ones we know, leave the rest. */}
          <h4>{t(notice.title)}</h4>
          <p>{notice.text}</p>
          {notice.copyright && <small>{notice.copyright}</small>}
          {notice.links && notice.links.length > 0 && (
            <nav aria-label={`${t(notice.title)} ${t("관련 링크")}`}>
              {notice.links.map((link, index) => (
                <a
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  tabIndex={linkTabIndex}
                  key={`${notice.id}-${link.href}-${index}`}
                >
                  {t(link.label)}
                </a>
              ))}
            </nav>
          )}
        </section>
      ))}
    </div>
  );
}
