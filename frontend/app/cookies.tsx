import { LegalDoc } from '@/src/components/marketing/LegalDoc';

export default function Cookies() {
  return (
    <LegalDoc
      eyebrow="LEGAL"
      title="Cookie Policy"
      seoTitle="Cookie Policy — Fitro"
      seoDescription="How Fitro uses cookies and similar tracking technologies on fitro.in, the categories of cookies we use, and how you can manage your preferences."
      path="/cookies"
      blocks={[
        { type: 'meta', label: 'Effective Date:', value: '[Insert Date]' },
        { type: 'meta', label: 'Last Updated:', value: '[Insert Date]' },
        {
          type: 'p',
          children:
            'This Cookie Policy explains how [Your Legal Company Name] ("Fitro," "we," "us," "our") uses cookies and similar tracking technologies on fitro.in and its associated application (the "Service"), and the choices available to you. This Policy should be read together with our Privacy Policy.',
        },

        { type: 'h2', text: '1. What Are Cookies' },
        {
          type: 'p',
          children:
            'Cookies are small text files placed on your device when you visit a website. They allow a website to recognize your device and store certain information about your preferences or past actions. Similar technologies referenced in this Policy include local storage and session storage used by web applications.',
        },

        { type: 'h2', text: '2. Categories of Cookies We Use' },
        {
          type: 'table',
          headers: ['Category', 'Purpose', 'Can Be Disabled?'],
          rows: [
            ['Strictly Necessary', 'Maintain your login session, remember security tokens, and enable core functionality of the Service. Without these, the Service cannot function.', 'No — required for the Service to operate'],
            ['Functional / Preference', 'Remember your selected settings, such as your preferred explanation depth or interface preferences.', 'Yes, via browser or in-app settings'],
            ['Analytics / Performance', 'Help us understand, in aggregate, how the Service is used, so that we can identify and fix issues and improve the product.', 'Yes, via cookie consent controls where presented'],
          ],
        },
        {
          type: 'p',
          children:
            'We do not use cookies for third-party advertising, and we do not permit third-party advertising networks to place tracking cookies on the Service.',
        },

        { type: 'h2', text: '3. Specific Cookies' },
        { type: 'p', children: 'The table below is illustrative and will be updated as our technology evolves:' },
        {
          type: 'table',
          headers: ['Cookie Name (example)', 'Category', 'Duration', 'Purpose'],
          rows: [
            ['session_token', 'Strictly Necessary', 'Session', 'Keeps you logged in during your visit'],
            ['auth_refresh', 'Strictly Necessary', 'Persistent (up to 30 days)', 'Maintains your login across visits'],
            ['pref_explanation_mode', 'Functional', 'Persistent (up to 1 year)', 'Remembers your last-used explanation mode'],
            ['analytics_id', 'Analytics', 'Persistent (up to 1 year)', 'Distinguishes unique visitors for aggregate usage analysis'],
          ],
        },

        { type: 'h2', text: '4. Your Choices' },
        { type: 'p', children: '4.1 Where required by applicable law, we will present a cookie consent banner on your first visit, allowing you to accept or reject non-essential cookie categories.' },
        { type: 'p', children: '4.2 You may also control cookies directly through your browser settings, including blocking or deleting cookies. Please note that disabling Strictly Necessary cookies will prevent you from logging in or using core features of the Service.' },
        { type: 'p', children: '4.3 Instructions for managing cookies in common browsers are available at:' },
        {
          type: 'ul',
          items: [
            'Google Chrome: chrome settings → Privacy and Security → Cookies',
            'Safari: Safari settings → Privacy',
            'Mozilla Firefox: Firefox settings → Privacy & Security',
            'Microsoft Edge: Edge settings → Cookies and site permissions',
          ],
        },

        { type: 'h2', text: '5. Changes to This Policy' },
        {
          type: 'p',
          children:
            'We may update this Cookie Policy periodically to reflect changes in the cookies we use or for other operational, legal, or regulatory reasons. The "Last Updated" date at the top of this Policy indicates when it was last revised.',
        },

        { type: 'h2', text: '6. Contact' },
        { type: 'p', children: 'Questions about our use of cookies may be directed to [support@fitro.in].' },
      ]}
    />
  );
}
