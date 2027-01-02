// Public Privacy Policy and Terms pages — reachable without login
// (Google OAuth branding links straight to /privacy and /terms).
import React, { useEffect } from 'react';
import { Logo } from '../components/ui';

const ISSUES_URL = 'https://github.com/tanvipatel-16/ORDEXA/issues';

function LegalShell({ title, intro, children }) {
  useEffect(() => { document.title = `${title} — ORDEXA`; }, [title]);
  return (
    <div className="landing legal-page">
      <header className="landing-nav">
        <a href="/" aria-label="ORDEXA home" style={{ textDecoration: 'none' }}><Logo /></a>
        <a className="btn-soft" href="/" style={{ textDecoration: 'none' }}>Back to ORDEXA</a>
      </header>
      <main className="legal-main">
        <div className="eyebrow">ORDEXA</div>
        <h1>{title}</h1>
        <p className="legal-updated">Last updated: 27 December 2026</p>
        <div className="card legal-card">
          <p className="legal-intro">{intro}</p>
          {children}
        </div>
        <p className="legal-cross">
          <a href="/contact">Contact</a> · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms and Conditions</a>
        </p>
      </main>
      <footer className="landing-foot">
        ORDEXA is a personal organisation tool. It does not diagnose or treat any medical condition.<br />
        <a href="/contact">Contact</a> · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms and Conditions</a> ·{' '}
        <a href="mailto:ptanvi628@gmail.com">ptanvi628@gmail.com</a>
      </footer>
    </div>
  );
}

function Section({ heading, children }) {
  return (
    <section className="legal-section">
      <h2>{heading}</h2>
      {children}
    </section>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      intro="ORDEXA is a calm personal organiser for tasks, notes, goals and important dates. This page explains, in plain words, what information ORDEXA keeps and why."
    >
      <Section heading="Not a medical service">
        <p>
          ORDEXA is an everyday organisation tool. It is not medical treatment, diagnosis or therapy,
          and it does not replace advice from a doctor or mental-health professional. If you are
          struggling, please reach out to a qualified professional or someone you trust.
        </p>
      </Section>

      <Section heading="Signing in with Google">
        <p>
          New accounts are created with Continue with Google. Google shares your name, your verified
          email address and, if available, your profile picture with ORDEXA so we can create your
          account. We never see or store your Google password.
        </p>
        <p>
          If you later set an ORDEXA password in Settings (for email-and-password login), it is stored
          only as a secure hash — never as plain text.
        </p>
      </Section>

      <Section heading="What you create in ORDEXA">
        <p>
          Your tasks, notes, goals, important dates, character choice and settings are stored in
          ORDEXA's database so they are there when you come back, on phone or laptop.
        </p>
        <p>
          Your data is private to your account: every request is checked against your signed-in user,
          so other ORDEXA users cannot see, edit or delete your lists and notes. We do not sell your
          personal information.
        </p>
      </Section>

      <Section heading="Cookies and local storage">
        <p>
          ORDEXA keeps your session token in your browser's local storage so you stay signed in.
          This is used only to recognise your account — not for advertising. Logging out removes it,
          and you can also clear it any time from your browser settings.
        </p>
      </Section>

      <Section heading="Exporting and deleting your data">
        <p>
          You stay in control: in <b>Settings</b> you can export all of your ORDEXA data as a file,
          or delete your account. Deleting your account permanently removes your account and its
          tasks, notes, goals and dates.
        </p>
      </Section>

      <Section heading="Contact">
        <p>
          Questions, bugs or feedback? Email <a href="mailto:ptanvi628@gmail.com">ptanvi628@gmail.com</a>, or open an issue on GitHub:{' '}
          <a href={ISSUES_URL} target="_blank" rel="noreferrer">github.com/tanvipatel-16/ORDEXA/issues</a>.
          GitHub issues are public, so never post passwords or private notes there.
        </p>
      </Section>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell
      title="Terms and Conditions"
      intro="By using ORDEXA you agree to these simple terms. ORDEXA is a personal organiser for tasks, notes, goals and important dates — everything in its place, and a little calmer."
    >
      <Section heading="Not medical advice">
        <p>
          ORDEXA is an organisation tool only. It does not provide medical treatment, diagnosis,
          therapy or medical advice, and nothing in ORDEXA replaces guidance from a qualified
          professional.
        </p>
      </Section>

      <Section heading="Your account">
        <p>
          You are responsible for your account and for keeping access to it safe — including your
          Google account and any ORDEXA password you set. Please use your own account and give
          accurate information when signing up.
        </p>
      </Section>

      <Section heading="Acceptable use">
        <p>
          Use ORDEXA for your own personal organisation. Do not misuse the service: no attempting to
          access another person's account or data, no disrupting or overloading the service, and no
          using ORDEXA for anything unlawful.
        </p>
      </Section>

      <Section heading="Provided as-is">
        <p>
          ORDEXA is provided “as is”, without warranties of any kind. We work to keep it running
          smoothly, but we cannot guarantee it will always be available or error-free. Please keep
          your own copy of anything truly important — you can export your data any time from Settings.
        </p>
      </Section>

      <Section heading="Changes to the service">
        <p>
          ORDEXA may change over time: features can be added, improved or removed, and these terms
          may be updated. The date at the top of this page shows when they last changed. Continuing
          to use ORDEXA after a change means you accept the updated terms.
        </p>
      </Section>

      <Section heading="Contact">
        <p>
          Questions about these terms? Email <a href="mailto:ptanvi628@gmail.com">ptanvi628@gmail.com</a>, or open an issue on GitHub:{' '}
          <a href={ISSUES_URL} target="_blank" rel="noreferrer">github.com/tanvipatel-16/ORDEXA/issues</a>.
          GitHub issues are public, so never post passwords or private notes there.
        </p>
      </Section>
    </LegalShell>
  );
}

export function ContactPage() {
  return (
    <LegalShell
      title="Contact"
      intro="Questions, bugs or feedback about ORDEXA? We would love to hear from you."
    >
      <Section heading="Email">
        <p>
          Write to <a href="mailto:ptanvi628@gmail.com">ptanvi628@gmail.com</a> and we will reply
          as soon as we can.
        </p>
      </Section>
      <Section heading="GitHub">
        <p>
          For bugs and feature ideas you can also open an issue on GitHub:{' '}
          <a href={ISSUES_URL} target="_blank" rel="noreferrer">github.com/tanvipatel-16/ORDEXA/issues</a>.
          GitHub issues are public, so never post passwords or private notes there.
        </p>
      </Section>
      <Section heading="Your data">
        <p>
          You can export or delete all of your ORDEXA data any time from Settings inside the app.
          For anything else about your account, email us at the address above.
        </p>
      </Section>
    </LegalShell>
  );
}
