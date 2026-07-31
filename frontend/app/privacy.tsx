import { LegalDoc } from '@/src/components/marketing/LegalDoc';

export default function Privacy() {
  return (
    <LegalDoc
      eyebrow="LEGAL"
      title="Privacy Policy"
      seoTitle="Privacy Policy — Fitro"
      seoDescription="How Fitro collects, uses, discloses, and protects your personal data. Includes your rights under the GDPR, UK GDPR, and applicable U.S. state privacy laws."
      path="/privacy"
      blocks={[
        { type: 'meta', label: 'Effective Date:', value: '[Insert Date]' },
        { type: 'meta', label: 'Last Updated:', value: '[Insert Date]' },
        {
          type: 'p',
          children:
            '[Your Legal Company Name] ("Fitro," "Company," "we," "us," or "our") is the data controller responsible for the personal data described in this Privacy Policy (the "Policy"), collected in connection with your access to and use of fitro.in and its associated application (the "Service"). This Policy should be read together with our Terms of Service and Cookie Policy.',
        },

        { type: 'h2', text: '1. Scope' },
        { type: 'p', children: 'This Policy applies to all individuals who access or use the Service, including prospective, active, and former Subscribers ("you," "User").' },

        { type: 'h2', text: '2. Categories of Personal Data We Collect' },
        { type: 'p', children: '2.1 Identity and Contact Data: name, email address, and password (stored in encrypted/hashed form) provided at registration.' },
        { type: 'p', children: '2.2 Billing Data: billing name and address, and transaction metadata associated with your Subscription; full payment card details are collected and processed directly by our payment processor and are not retained on our own systems.' },
        { type: 'p', children: '2.3 Usage Data: the topics you study, questions submitted to the Educational Content system, responses received, progress and mastery indicators, and general interaction patterns with the Service.' },
        { type: 'p', children: '2.4 Technical Data: IP address, device and browser type, operating system, and approximate location inferred from IP address (typically country or region level).' },
        { type: 'p', children: '2.5 Communications Data: correspondence between you and our support team.' },

        { type: 'h2', text: '3. Legal Bases and Purposes of Processing' },
        { type: 'p', children: 'Where the EU or UK General Data Protection Regulation applies to our processing of your personal data, we rely on the following legal bases:' },
        {
          type: 'table',
          headers: ['Purpose', 'Data Used', 'Legal Basis'],
          rows: [
            ['Creating and administering your Account', 'Identity and Contact Data', 'Performance of a contract'],
            ['Processing Subscription payments', 'Billing Data', 'Performance of a contract'],
            ['Providing and personalizing Educational Content', 'Usage Data', 'Performance of a contract'],
            ['Improving our teaching methodology and Service quality', 'Usage Data (aggregated/pseudonymized where feasible)', 'Legitimate interests'],
            ['Securing the Service and preventing abuse', 'Technical Data', 'Legitimate interests'],
            ['Responding to support inquiries', 'Communications Data', 'Performance of a contract / legitimate interests'],
            ['Sending Service-related and, where consented, marketing communications', 'Identity and Contact Data', 'Contractual necessity / consent'],
            ['Complying with legal and tax obligations', 'Billing Data', 'Legal obligation'],
          ],
        },

        { type: 'h2', text: '4. Automated Processing and Artificial Intelligence' },
        { type: 'p', children: '4.1 The Service uses artificial intelligence technology to generate Educational Content in response to your queries. Your submitted questions and topic requests are processed by this technology in order to produce a response; this processing is necessary for performance of our contract with you and does not involve fully automated decision-making that produces legal or similarly significant effects concerning you.' },
        { type: 'p', children: '4.2 We do not use your Usage Data to make automated decisions that affect your legal rights or academic standing.' },

        { type: 'h2', text: '5. Disclosure of Personal Data' },
        { type: 'p', children: '5.1 We do not sell your personal data.' },
        { type: 'p', children: '5.2 We disclose personal data to the following categories of recipients, each engaged under contractual terms requiring appropriate confidentiality and security safeguards:' },
        { type: 'p', children: '(a) infrastructure and hosting providers, who store and process data on our behalf to operate the Service;' },
        { type: 'p', children: '(b) artificial intelligence processing providers, who process the content of your study queries in order to generate Educational Content;' },
        { type: 'p', children: '(c) payment processors, who handle billing on our behalf;' },
        { type: 'p', children: '(d) professional advisers (legal, accounting) where necessary for our legitimate business purposes;' },
        { type: 'p', children: '(e) regulatory or law enforcement authorities, where required by applicable law.' },
        { type: 'p', children: '5.3 In the event of a merger, acquisition, restructuring, or sale of assets, personal data may be transferred to the acquiring entity, subject to equivalent protections.' },

        { type: 'h2', text: '6. International Data Transfers' },
        { type: 'p', children: 'Where your personal data is transferred to a country outside the European Economic Area, United Kingdom, or your country of residence, we ensure such transfers are subject to appropriate safeguards, such as the European Commission\'s Standard Contractual Clauses, the UK International Data Transfer Addendum, or an applicable adequacy decision.' },

        { type: 'h2', text: '7. Data Retention' },
        { type: 'p', children: 'We retain personal data for as long as your Account remains active, and for a reasonable period thereafter to comply with our legal, tax, and accounting obligations, resolve disputes, and enforce our agreements. Upon expiry of the applicable retention period, personal data is securely deleted or anonymized.' },

        { type: 'h2', text: '8. Your Rights' },
        { type: 'p', children: 'Subject to applicable law, you may have the right to:' },
        { type: 'p', children: '(a) request access to the personal data we hold about you;' },
        { type: 'p', children: '(b) request rectification of inaccurate personal data;' },
        { type: 'p', children: '(c) request erasure of your personal data;' },
        { type: 'p', children: '(d) object to or request restriction of certain processing;' },
        { type: 'p', children: '(e) request portability of personal data you have provided to us;' },
        { type: 'p', children: '(f) withdraw consent at any time where processing is based on consent, without affecting the lawfulness of processing carried out prior to withdrawal;' },
        { type: 'p', children: '(g) lodge a complaint with your local data protection supervisory authority.' },
        { type: 'p', children: 'To exercise any of these rights, contact us at [support@fitro.in]. We will respond within the period required by applicable law (generally one month under the GDPR, extendable in certain circumstances).' },
        { type: 'p', children: 'Residents of certain U.S. states may have additional rights, including the right to know, delete, and opt out of the sale or sharing of personal information; we do not sell personal information as defined under such laws.' },

        { type: 'h2', text: '9. Data Security' },
        { type: 'p', children: 'We implement appropriate technical and organizational measures, including encryption in transit, access controls, and secure infrastructure, designed to protect personal data against unauthorized access, alteration, disclosure, or destruction. No method of transmission or storage is completely secure, and we cannot guarantee absolute security.' },

        { type: 'h2', text: '10. Children\'s Privacy' },
        { type: 'p', children: 'The Service is directed at medical and health-sciences students and is not intended for, and is not directed at, children under the age of sixteen (16). We do not knowingly collect personal data from children under this age. If we become aware that we have inadvertently collected such data, we will take steps to delete it promptly.' },

        { type: 'h2', text: '11. Cookies' },
        { type: 'p', children: 'Our use of cookies and similar tracking technologies is described in full in our separate Cookie Policy.' },

        { type: 'h2', text: '12. Changes to This Policy' },
        { type: 'p', children: 'We may update this Policy from time to time to reflect changes in our practices or applicable law. We will post the updated Policy with a revised "Last Updated" date and, for material changes, will provide reasonable advance notice to active Subscribers.' },

        { type: 'h2', text: '13. Contact and Data Protection Inquiries' },
        { type: 'p', children: 'For any questions regarding this Policy or to exercise your data protection rights, please contact us at:' },
        { type: 'p', children: '[support@fitro.in]' },
        { type: 'p', children: '[Registered Address].' },
      ]}
    />
  );
}
