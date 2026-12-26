import React from 'react';
import { LegalLayout } from '../components/Legal/LegalLayout';

export const PrivacyPolicyPage: React.FC = () => {
  return (
    <LegalLayout
      activePage="privacy"
      title="Privacy Policy"
      effectiveDate="26 December 2026"
      lastUpdated="26 December 2026"
    >
      <section>
        <p>
          Horizon Studio is a creative editing platform operated by LightWayCo (&ldquo;Horizon Studio&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;). This Privacy Policy explains what information we collect, how we use it, and the choices you have when you use Horizon Studio at{' '}
          <a href="https://horizon.lightwayco.space">https://horizon.lightwayco.space</a>.
        </p>
      </section>

      <section>
        <h2>1. Using Horizon Studio as a guest</h2>
        <p>
          You can use many Horizon Studio editing features without creating an account. When you work as a guest, your images, designs, drafts, and exports may be processed and stored locally in your browser using technologies such as local storage, IndexedDB, and browser cache. Guest content stored only on your device may be lost if you clear your browser data, change devices, or use private browsing.
        </p>
        <p>
          If you choose to sign in, back up, sync, save, or upload a project or media file, the relevant content may be transmitted to and stored by our service providers as described below.
        </p>
      </section>

      <section>
        <h2>2. Information we collect</h2>

        <h3>Account and sign-in information</h3>
        <p>When you create or use an account, we may collect:</p>
        <ul>
          <li>Your email address;</li>
          <li>Your name and profile picture if you sign in with Google and Google provides them to us;</li>
          <li>A unique account/user identifier;</li>
          <li>Authentication records, such as sign-in method, session information, and account creation or last sign-in dates;</li>
          <li>Verification information needed to send and confirm one-time sign-in codes.</li>
        </ul>
        <p>
          When you use Google Sign-In, Google shares only the basic profile information you authorize, such as your name, email address, profile picture, and Google account identifier. We do not receive your Google password.
        </p>

        <h3>Your projects and media</h3>
        <p>If you save, back up, sync, or upload content while signed in, we may store:</p>
        <ul>
          <li>Project and draft data;</li>
          <li>Images, media files, thumbnails, and exported creative assets you choose to upload or back up;</li>
          <li>Project names, settings, timestamps, and related metadata.</li>
        </ul>
        <p>
          Account-backed media is intended to be stored in private storage associated with your account.
        </p>

        <h3>Communications</h3>
        <p>
          If you contact us for support or feedback, we may collect your name, email address, message contents, and any attachments or diagnostic information you choose to send.
        </p>

        <h3>Technical, device, and security information</h3>
        <p>
          When you use Horizon Studio, we and our service providers may automatically process technical information such as:
        </p>
        <ul>
          <li>IP address;</li>
          <li>Browser, device, and operating-system information;</li>
          <li>Pages or features accessed, timestamps, and error or security logs;</li>
          <li>Session and authentication tokens stored in your browser;</li>
          <li>Bot-protection and abuse-prevention signals, including Cloudflare Turnstile verification data;</li>
          <li>Basic product usage analytics on the production site via Google Analytics 4 (with IP anonymization enabled), such as page views and feature interactions (e.g., export actions), not including the contents of your photos or videos.</li>
        </ul>
        <p>
          We use essential cookies, local storage, IndexedDB, and similar technologies to keep you signed in, remember preferences and drafts, provide offline/PWA functionality, protect accounts, and operate the service. On the production website, Google Analytics 4 may also set analytics cookies or identifiers to measure site traffic and feature usage unless blocked by your browser settings or privacy extensions.
        </p>
      </section>

      <section>
        <h2>3. How we use information</h2>
        <p>We use information to:</p>
        <ul>
          <li>Provide, operate, maintain, and improve Horizon Studio;</li>
          <li>Create and secure accounts and authenticate users;</li>
          <li>Send one-time sign-in codes and important account or security messages;</li>
          <li>Save, back up, sync, restore, and export your projects and media when you use those features;</li>
          <li>Respond to support requests and feedback;</li>
          <li>Detect, prevent, and investigate fraud, abuse, unauthorized access, and security incidents;</li>
          <li>Measure overall site traffic and feature usage with Google Analytics 4, understand reliability and performance, and fix errors;</li>
          <li>Comply with legal obligations and enforce our Terms of Service.</li>
        </ul>
        <p>We do not sell your personal information.</p>
      </section>

      <section>
        <h2>4. Service providers and sharing</h2>
        <p>
          We share information only as needed with service providers that help us operate Horizon Studio, including providers for:
        </p>
        <ul>
          <li>Authentication, database, storage, and backend infrastructure, including Supabase;</li>
          <li>Google Sign-In, provided by Google;</li>
          <li>Bot protection, including Cloudflare Turnstile;</li>
          <li>Transactional email delivery for sign-in codes, including Resend;</li>
          <li>Website hosting and content delivery, including Netlify;</li>
          <li>Production usage analytics, including Google Analytics 4 (provided by Google, with IP anonymization enabled);</li>
          <li>Web fonts delivered by Google Fonts;</li>
          <li>Sample and template stock preview images served from Unsplash;</li>
          <li>Business email and support communications.</li>
        </ul>
        <p>
          These providers process information under their own terms and privacy policies and only for the services they provide to us.
        </p>
        <p>
          We may also disclose information if required by law, legal process, or a valid government request; to protect the rights, safety, and security of Horizon Studio, LightWayCo, our users, or others; to investigate abuse or security incidents; or in connection with a merger, acquisition, restructuring, or transfer of assets, subject to appropriate confidentiality and notice where required.
        </p>
      </section>

      <section>
        <h2>5. Data retention</h2>
        <p>
          We retain account information, projects, drafts, and uploaded media while your account is active or as needed to provide the service. If you delete content or your account, we will delete or de-identify associated personal information within a reasonable period, except where retention is required for security, fraud prevention, dispute resolution, backups, or legal compliance. Technical and security logs are retained only for as long as reasonably necessary for those purposes.
        </p>
        <p>
          Content stored only in your browser remains under your control and can be removed by clearing your browser storage for Horizon Studio.
        </p>
      </section>

      <section>
        <h2>6. Your choices and rights</h2>
        <p>Depending on your location and applicable law, you may have the right to:</p>
        <ul>
          <li>Access or receive a copy of your personal information;</li>
          <li>Correct inaccurate information;</li>
          <li>Delete your account and associated personal information;</li>
          <li>Export your projects or data where export tools are available;</li>
          <li>Withdraw consent where processing is based on consent;</li>
          <li>Object to or restrict certain processing;</li>
          <li>Complain to a data-protection authority.</li>
        </ul>
        <p>
          You can manage or delete projects through Horizon Studio where those controls are available. To make a privacy request, contact us at{' '}
          <a href="mailto:bastav@lightwayco.space">bastav@lightwayco.space</a>. We may need to verify your identity before completing a request.
        </p>
        <p>
          You can also limit or block Google Analytics 4 cookies using your browser settings, privacy extensions, or Google&rsquo;s Analytics opt-out browser add-on.
        </p>
        <p>
          If you signed in with Google, you can also revoke Horizon Studio&rsquo;s access from your Google Account permissions settings. Revoking Google access does not automatically delete your Horizon Studio account or backed-up content; contact us or use account-deletion controls if you want that data deleted.
        </p>
      </section>

      <section>
        <h2>7. Security</h2>
        <p>
          We use reasonable administrative, technical, and organizational measures designed to protect personal information, including authenticated access controls and private account storage. No internet service can guarantee absolute security. Please keep your email and Google accounts secure and notify us if you suspect unauthorized access to your Horizon Studio account.
        </p>
      </section>

      <section>
        <h2>8. Children</h2>
        <p>
          Horizon Studio is not directed to children under 13, or under the minimum age required in your country to consent to online services. If you believe a child has provided personal information to us without appropriate consent, contact us at{' '}
          <a href="mailto:bastav@lightwayco.space">bastav@lightwayco.space</a> and we will take appropriate steps to delete it.
        </p>
      </section>

      <section>
        <h2>9. International processing</h2>
        <p>
          Our service providers may process and store information in countries other than your country of residence. Where required, we use appropriate safeguards for international transfers.
        </p>
      </section>

      <section>
        <h2>10. Changes to this policy</h2>
        <p>
          We may update this Privacy Policy as Horizon Studio changes. We will update the &ldquo;Last updated&rdquo; date and, for material changes, provide notice through the service or by email where appropriate. Your continued use of Horizon Studio after an update takes effect means the updated policy applies to your use.
        </p>
      </section>

      <section>
        <h2>11. Contact</h2>
        <p>For privacy questions or requests, contact:</p>
        <p>
          <strong>LightWayCo / Horizon Studio</strong>
          <br />
          Email: <a href="mailto:bastav@lightwayco.space">bastav@lightwayco.space</a>
          <br />
          Website: <a href="https://horizon.lightwayco.space">https://horizon.lightwayco.space</a>
        </p>
      </section>
    </LegalLayout>
  );
};
