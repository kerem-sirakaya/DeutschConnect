import { useActiveTrack } from '../../hooks/useActiveTrack.js';
import { useEffect, useId, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { useI18n } from '../../i18n/LanguageContext.jsx';
import Icon from '../Icon.jsx';
import { NAV_ITEMS, sectionForPath } from './navigation.js';

const primary = ['home', 'discover', 'community'];
const directItems = NAV_ITEMS.filter((item) => primary.includes(item.id));
const moreItems = NAV_ITEMS.filter((item) => !primary.includes(item.id));

export default function MainNav({ variant = 'bottom' }) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const active = sectionForPath(pathname);
  const mobile = variant === 'bottom';
  const current = moreItems.find((item) => item.id === active);
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!mobile) return;
    // Ein unsichtbarer modaler Dialog würde nach dem Wechsel zum Desktop die Seite sperren.
    const desktop = window.matchMedia('(min-width: 1050px)');
    const close = () => dialog.current?.close();
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, [mobile]);

  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  const renderItem = (item) => (
    <li key={item.id}>
      <Link
        to={item.to}
        className={`main-nav__link${active === item.id ? ' active' : ''}`}
        aria-current={active === item.id ? 'page' : undefined}
        onClick={() => dialog.current?.close()}
      >
        <Icon name={item.icon} size={mobile ? 21 : 18} />
        <span className="main-nav__label">{t(item.labelKey)}</span>
      </Link>
    </li>
  );

  return (
    <nav className={`main-nav main-nav--${variant}`} aria-label={t('nav.mainLabel')}>
      <ul className="main-nav__list" ref={useActiveTrack()}>
        {(mobile ? directItems : NAV_ITEMS).map(renderItem)}
        {mobile && (
          <li>
            <button
              type="button"
              className={`main-nav__link${current ? ' active' : ''}`}
              aria-haspopup="dialog"
              aria-current={current ? 'location' : undefined}
              onClick={() => dialog.current.showModal()}
            >
              <Icon name="menu" size={21} />
              <span className="main-nav__label">{t('nav.more')}</span>
              {current && <span className="visually-hidden"> · {t(current.labelKey)}</span>}
            </button>
          </li>
        )}
      </ul>
      {mobile && (
        <dialog
          className="nav-dialog"
          ref={dialog}
          aria-labelledby={titleId}
          onClick={(event) => {
            if (event.target === event.currentTarget) dialog.current.close();
          }}
        >
          <div className="nav-dialog__body">
            <div className="section__head">
              <h2 id={titleId}>{t('nav.more')}</h2>
              <button
                type="button"
                className="icon-button"
                aria-label={t('common.close')}
                onClick={() => dialog.current.close()}
              >
                <Icon name="close" size={22} />
              </button>
            </div>
            <ul>{moreItems.map(renderItem)}</ul>
          </div>
        </dialog>
      )}
    </nav>
  );
}
