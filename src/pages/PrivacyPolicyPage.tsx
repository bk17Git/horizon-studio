import React from 'react';
import { LegalLayout } from '../components/Legal/LegalLayout';

export const PrivacyPolicyPage: React.FC = () => {
  return (
    <LegalLayout
      activePage="privacy"
      title="Privacy Policy"
      effectiveDate="26 December 2026"
      lastUpdated="31 December 2026"
    >
      <section>
        <p>
          Horizon Studio is a creative editing platform operated by LightWayCo (&ldquo;Horizon Studio&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;). This Privacy Policy explains what information we collect, how we use it, and the choices you have when you use Horizon Studio at{' '}
          <a href="https://horizon.lightwayco.space">https://horizon.lightwayco.space</a>.
        </p>
      </section>

      <section>
        <h2>1. Local-only storage for photos, videos, and drafts</h2>
        <p>
          Horizon Studio is designed so that your creative files stay on your own device. <strong>We do not upload, store, sync, or back up your photos, videos, images, thumbnails, project drafts, or exported assets to Horizon Studio&rsquo;s cloud servers.</strong>
        </p>
        <p>
          When you edit on the web (whether as a guest or while signed in), your photos, videos, designs, drafts, and exports are processed and stored locally in your browser using technologies such as local storage, IndexedDB, and browser cache. In future mobile apps, your media stays stored locally on your phone or device storage.
        </p>
        <p>
          If original files remain on your device (for example, if you uninstall and reinstall a mobile app while the files are still saved on your phone), you may still access them where supported by your operating system. On web browsers, clearing browser or site data, using private browsing, or changing devices may remove locally stored drafts. <strong>If you delete or lose the original files on your device or clear your browser storage, your photos, videos, and projects are permanently lost and cannot be recovered by Horizon Studio.</strong>
        </p>
        <p>
          Signing in with Google or an email one-time code is required to access and use Horizon Studio&rsquo;s editing tools. Your account is used for authentication, account management, and an optional lightweight metadata-only project index (title, format, slide count, status, timestamps, and a friendly device label) so your Profile can show total projects across your devices and which device stores each project. No photos, videos, audio, thumbnails, or project drafts are uploaded to our cloud.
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

        <h3>Your photos, videos, and projects</h3>
        <p>
          We do <strong>not</strong> collect or upload your photos, videos, audio, project drafts, thumbnails, or exported media to our cloud servers. Those files remain strictly on your device under your control.
        </p>
        <p>
          To help users signed in on multiple devices (such as a laptop and a phone), Horizon Studio stores only lightweight project metadata linked to your account: project title, format/type (photo, carousel, or video), aspect ratio, slide count, active/deleted status, timestamps, and a random device identifier with a browser-derived or user-chosen device label. This metadata is shown inside your Profile so you can see total projects created and which device stores each project.
        </p>

        <h3>Camera &amp; microphone (Camera Teleprompter)</h3>
        <p>
          If you choose <strong>Camera Teleprompter</strong>, Horizon Studio requests access to your device&rsquo;s camera and microphone strictly to preview your framing, show the top-edge script overlay, and record takes directly in your browser. Recorded photos and videos stay 100% locally on your device for download or editing and are <strong>never</strong> uploaded to Horizon Studio servers or AI providers.
        </p>

        <h3>Optional text-only AI assistance</h3>
        <p>
          When you explicitly click an AI writing action (such as <strong>Write with Free AI</strong> or <strong>AI Polish</strong>), only the short text prompt you submit (along with format, platform, niche, and tone) is sent statelessly over HTTPS through Horizon Studio&rsquo;s Cloudflare Worker proxy to <strong>Cloudflare Workers AI</strong> (primary; zero data retention by default and no model training on customer content) or <strong>Groq</strong> (fallback; Global Zero Data Retention enabled). Your photos, videos, audio files, thumbnails, and stored local projects are <strong>never</strong> uploaded or sent to AI providers.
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
          We use essential cookies, local storage, IndexedDB, and similar technologies to keep you signed in, remember preferences and local drafts, provide offline/PWA functionality, protect accounts, and operate the service. On the production website, Google Analytics 4 may also set analytics cookies or identifiers to measure site traffic and feature usage unless blocked by your browser settings or privacy extensions.
        </p>
      </section>

      <section>
        <h2>3. How we use information</h2>
        <p>We use information to:</p>
        <ul>
          <li>Provide, operate, maintain, and improve Horizon Studio;</li>
          <li>Create and secure accounts and authenticate users;</li>
          <li>Send one-time sign-in codes and important account or security messages;</li>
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
          <li>Authentication, account profile storage, and backend infrastructure, including Supabase (used for accounts only—not for storing your photos, videos, or media files);</li>
          <li>Google Sign-In, provided by Google;</li>
          <li>Bot protection, including Cloudflare Turnstile;</li>
          <li>Optional stateless text-only AI assistance routed via a Cloudflare Worker proxy to Cloudflare Workers AI (primary, zero data retention, no training) and Groq (fallback, Global Zero Data Retention enabled) only when you explicitly request AI generation or polishing;</li>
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
          We retain account information while your account is active or as needed to provide authentication and account services. If you delete your account, we will delete or de-identify associated personal information within a reasonable period, except where retention is required for security, fraud prevention, dispute resolution, or legal compliance. Technical and security logs are retained only for as long as reasonably necessary for those purposes.
        </p>
        <p>
          All photos, videos, projects, and drafts stored locally on your device remain strictly under your control. Deleting your Horizon Studio account does not automatically erase files saved on your device, and clearing your browser storage or deleting original device files permanently removes local drafts and media.
        </p>
      </section>

      <section>
        <h2>6. Your choices and rights</h2>
        <p>Depending on your location and applicable law, you may have the right to:</p>
        <ul>
          <li>Access or receive a copy of your personal information;</li>
          <li>Correct inaccurate information;</li>
          <li>Delete your account and associated personal information;</li>
          <li>Export your creative work locally using Horizon Studio&rsquo;s export tools;</li>
          <li>Withdraw consent where processing is based on consent;</li>
          <li>Object to or restrict certain processing;</li>
          <li>Complain to a data-protection authority.</li>
        </ul>
        <p>
          You can manage or delete local projects directly in Horizon Studio or delete your account from the Account menu. To make a privacy request, contact us at{' '}
          <a href="mailto:bastav@lightwayco.space">bastav@lightwayco.space</a>. We may need to verify your identity before completing a request.
        </p>
        <p>
          You can also limit or block Google Analytics 4 cookies using your browser settings, privacy extensions, or Google&rsquo;s Analytics opt-out browser add-on.
        </p>
        <p>
          If you signed in with Google, you can also revoke Horizon Studio&rsquo;s access from your Google Account permissions settings. Revoking Google access does not automatically delete your Horizon Studio account; contact us or use account-deletion controls if you want your account data deleted.
        </p>
      </section>

      <section>
        <h2>7. Security</h2>
        <p>
          We use reasonable administrative, technical, and organizational measures designed to protect account information, including authenticated access controls. Because your photos, videos, and project drafts stay locally on your device, protecting those files also depends on your device security and backups. No internet service can guarantee absolute security. Please keep your email and Google accounts secure and notify us if you suspect unauthorized access to your Horizon Studio account.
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
          Our service providers may process and store account and technical information in countries other than your country of residence. Where required, we use appropriate safeguards for international transfers.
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
