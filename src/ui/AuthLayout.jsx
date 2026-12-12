import { BrandMark } from './AppShell.jsx';

// Sign-in / sign-up. Narrow: one column (head, scrolling form, bottom action area).
// Wide (frame >= 720px): the form column on the right, an atmosphere panel on the left.
// fields: the form body. primary: the main <Button block>. alt: the "no account? sign up" line.
// tagline: text on the art panel, wrap the highlighted word in <em>.
export function AuthLayout({ title, subtitle, fields, primary, alt, tagline, tools }) {
  return (
    <div className="sh-frame"><div className="sh theme-admin sh--auth">
      <section className="sh-auth__form">
        <header className="sh-auth__head">
          <BrandMark />
          <div className="sh-top__tools">{tools}</div>
        </header>
        <div className="sh-scroll">
          <div className="sh-content sh-content--form">
            <div className="sh-ph"><div className="sh-ph__text"><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div></div>
            {fields}
          </div>
        </div>
        <div className="sh-actions">
          <div className="sh-actions__in sh-actions__in--stack">{primary}{alt}</div>
        </div>
      </section>
      <aside className="sh-auth__art" aria-hidden="true">
        <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice">
          <path d="M-20 420C80 380 120 260 200 250S320 140 430 60" fill="none" stroke="var(--color-primary)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="3 9" strokeLinecap="round" />
          <circle cx="200" cy="250" r="9" fill="var(--color-primary)" />
          <circle cx="330" cy="130" r="9" fill="var(--color-primary)" />
          <circle cx="90" cy="120" r="70" fill="#7B7FF5" fillOpacity=".35" />
          <circle cx="320" cy="380" r="110" fill="#7B7FF5" fillOpacity=".35" />
        </svg>
        {tagline && <p className="sh-auth__tag">{tagline}</p>}
      </aside>
    </div></div>
  );
}
