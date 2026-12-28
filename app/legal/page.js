import Link from "next/link";

export const metadata = { title: "Terms & Privacy — landr.fyi" };

function Section({ id, title, children }) {
  return (
    <section id={id} className="mb-16 scroll-mt-8">
      <h2 className="text-2xl font-bold mb-6 pb-2 border-b">{title}</h2>
      <div className="space-y-6 text-gray-600 leading-relaxed">{children}</div>
    </section>
  );
}

function Item({ title, children }) {
  return (
    <div>
      <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

const List = ({ children }) => <ul className="list-disc ml-6 space-y-1">{children}</ul>;

const ContactLink = ({ children = "contact form" }) => (
  <a href="/contact" className="text-indigo-600 underline">{children}</a>
);

export default function Legal() {
  return (
    <main className="min-h-screen bg-white text-gray-900">
      <nav className="flex justify-between items-center px-8 py-6 max-w-6xl mx-auto border-b">
        <Link href="/" className="text-3xl font-bold text-indigo-600">landr.fyi</Link>
        <a href="/browse" className="text-sm text-gray-500 hover:text-indigo-600 transition">
          Browse Resumes
        </a>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-4xl font-extrabold mb-2">Terms &amp; Privacy</h1>
        <p className="text-gray-400 text-sm mb-4">Last updated: December 28, 2026</p>
        <p className="text-sm mb-16 flex gap-4">
          <a href="#terms" className="text-indigo-600 underline">Terms of Service</a>
          <a href="#privacy" className="text-indigo-600 underline">Privacy Policy</a>
        </p>

        <Section id="terms" title="Terms of Service">
          <Item title="1. Agreement">
            <p>landr.fyi (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is a website where people share anonymized resumes. By using it, you agree to these terms. If you don&apos;t agree, please don&apos;t use the site.</p>
          </Item>
          <Item title="2. Age">
            <p>You must be at least 16 years old to use landr.fyi. If you are under 18, you must have permission from a parent or guardian.</p>
          </Item>
          <Item title="3. Resumes you submit">
            <p>By submitting a resume, you confirm that:</p>
            <List>
              <li>It is your own resume, it is truthful, and you have the right to share it.</li>
              <li>You have removed personal details, such as names, contact information, addresses and personal links, including other people&apos;s.</li>
              <li>It contains nothing confidential, such as an employer&apos;s trade secrets.</li>
              <li>You understand that it will be public, together with the role, company, industry, years of experience and year hired you enter.</li>
            </List>
            <p>You keep ownership of your resume. You give us a non-exclusive, royalty-free, worldwide permission to store, format and show it on landr.fyi until it is deleted.</p>
            <p>You need an account to submit, and each account can share one new resume every 30 days.</p>
            <p>We automatically look for email addresses, phone numbers and links, but this can miss some, and it can&apos;t detect names or street addresses. Nobody reviews resumes before they appear. Even without your name, someone who knows you may recognize you from your work history.</p>
            <p>Resumes marked &ldquo;Sample&rdquo; are made-up examples that we added. They don&apos;t describe real people.</p>
          </Item>
          <Item title="4. Editing and deleting a resume">
            <p>You can edit or delete your resume from your profile page at any time. If you change the company, a verified badge is removed. If you can&apos;t get into your account, ask us through the <ContactLink />. We can&apos;t remove copies that other people or search engines have already made.</p>
          </Item>
          <Item title="5. AI features">
            <p>&ldquo;Anonymize with AI&rdquo;, &ldquo;Resume Match&rdquo; and &ldquo;Ask Landr&rdquo; use artificial intelligence, which makes mistakes. The anonymizer can miss personal details, so check the result yourself before submitting. Resume Match scores are estimates to help you improve your resume, and Ask Landr answers can be wrong or incomplete. They are not hiring decisions or career advice, and employers must not use them to screen candidates. Ask Landr pauses for a few minutes if someone keeps sending messages that have nothing to do with resumes.</p>
          </Item>
          <Item title="6. Verified badges">
            <p>A badge means that the person who submitted the resume confirmed an email address at the company shown. It does not mean that we checked the resume&apos;s contents, or that the company endorses it. You may only request a badge with a work email you are allowed to use.</p>
          </Item>
          <Item title="7. Using resumes on this site">
            <p>Use resumes here for reference and inspiration. Don&apos;t present someone else&apos;s experience as your own, copy resumes in bulk, or republish them.</p>
          </Item>
          <Item title="8. Not allowed">
            <List>
              <li>Submitting false resumes, or someone else&apos;s.</li>
              <li>Trying to find out who wrote a resume, or contacting or harassing them.</li>
              <li>Faking badges, attacking or overloading the site, or collecting its data with automated tools.</li>
              <li>Anything illegal, or that violates someone else&apos;s rights.</li>
            </List>
            <p>We may remove content or block access if we believe these terms were broken or to protect the site or its users.</p>
          </Item>
          <Item title="9. Copyright and other complaints">
            <p>If something here violates your rights or identifies you, use the <ContactLink /> and include the resume&apos;s link and what is wrong. We&apos;ll review it and remove it where appropriate.</p>
          </Item>
          <Item title="10. No guarantees">
            <p>The site is provided &ldquo;as is&rdquo;, without warranties of any kind. We don&apos;t guarantee that resumes are accurate, that the site will always work, or that using it will lead to an interview or a job. Company names belong to their owners, and we are not affiliated with them.</p>
          </Item>
          <Item title="11. Limit of liability">
            <p>To the extent the law allows, landr.fyi and the people who run it are not liable for indirect or consequential losses, or for losses caused by content that users submit. Nothing in these terms limits rights or liability that can&apos;t be limited by law.</p>
          </Item>
          <Item title="12. Governing law">
            <p>These terms are governed by the laws of the Commonwealth of Virginia, USA. Disputes will be handled by the courts located in Virginia, unless the law where you live gives you the right to use your local courts.</p>
          </Item>
          <Item title="13. Changes">
            <p>We may update these terms. The date at the top shows the latest version. If you keep using the site after a change, the new version applies to you.</p>
          </Item>
        </Section>

        <Section id="privacy" title="Privacy Policy">
          <Item title="1. What we collect">
            <List>
              <li><strong>Your resume submission:</strong> the text you submit and the details you enter with it. This is public. Your original file stays on your device and is never uploaded.</li>
              <li><strong>Your account email,</strong> if you sign in. It is not shown publicly. Resumes you submit are linked to your account by a private ID number.</li>
              <li><strong>Your work email,</strong> if you ask for a verified badge. It is stored privately and never shown.</li>
              <li><strong>Messages</strong> you send us, with your email address and your name if you give it.</li>
              <li><strong>Visits:</strong> a count of visitors, the number of views of each resume, and general usage statistics.</li>
              <li><strong>Usage limits:</strong> to prevent abuse, we count how often AI features, badge requests, resume submissions and the contact form are used, and when Ask Landr declines a message, but not what it said. For the contact form, we use a scrambled code made from your IP address, not the address itself. We delete old counts after about two days, the next time someone uses one of these features.</li>
            </List>
          </Item>
          <Item title="2. How we use it">
            <p>To run the site, sign you in, confirm badges, answer messages, and prevent abuse. We don&apos;t sell your information or use it for advertising.</p>
          </Item>
          <Item title="3. AI features">
            <p>When you use &ldquo;Anonymize with AI&rdquo;, &ldquo;Resume Match&rdquo; or &ldquo;Ask Landr&rdquo;, the text you provide, including any personal details still in it, is sent to Anthropic, which runs the AI. We don&apos;t save the text you enter in Resume Match, the version you send to the anonymizer, or your Ask Landr chats. Ask Landr also sends Anthropic the public resumes on this site so it can answer questions about them. Email addresses, phone numbers and links are removed from your Ask Landr questions first, when we can detect them. Anthropic may keep what we send for a limited time under its own <a href="https://privacy.claude.com" className="text-indigo-600 underline">privacy terms</a>.</p>
          </Item>
          <Item title="4. Companies that help us run the site">
            <p>They receive only what they need for their part:</p>
            <List>
              <li><strong>Supabase:</strong> database, sign-in and PDF storage.</li>
              <li><strong>Vercel:</strong> hosting and usage statistics.</li>
              <li><strong>Anthropic:</strong> AI features.</li>
              <li><strong>Brevo:</strong> sends badge emails, and delivers your messages to us.</li>
              <li><strong>Clearbit (HubSpot):</strong> looks up company names and their web domains. It receives the company name you type and, like any website your browser contacts, your IP address.</li>
              <li><strong>Google and unpkg:</strong> your browser loads company logos from Google, and the tool that reads PDFs from unpkg. Like any website you load from, they can see your IP address. They don&apos;t receive your resume.</li>
            </List>
            <p>We may also share information if the law requires it.</p>
          </Item>
          <Item title="5. Cookies and browser storage">
            <p>We use your browser&apos;s storage to keep you signed in, to return you to the right page after sign-in, to keep your Ask Landr chat until you close the tab, and to avoid counting your visit twice. We don&apos;t use advertising cookies.</p>
          </Item>
          <Item title="6. How long we keep it">
            <p>We keep resumes and account emails until they are deleted. Deleting a resume also deletes its PDF and the work email used for its badge. Backups may last a little longer.</p>
          </Item>
          <Item title="7. Your choices">
            <p>You can edit or delete your resumes from your profile page. To delete your account, or to see or correct what we hold about you, use the <ContactLink />. We&apos;ll respond within 30 days, and may ask you to confirm that the request is really from you.</p>
          </Item>
          <Item title="8. Children">
            <p>landr.fyi is not for anyone under 16. If you believe someone under 16 has given us information, tell us and we&apos;ll delete it.</p>
          </Item>
          <Item title="9. Security and location">
            <p>We take reasonable steps to protect your information, but no website is completely secure. landr.fyi is run from the United States, and information may be processed there and in other countries where these companies operate.</p>
          </Item>
          <Item title="10. Contact">
            <p>Questions or requests? Use our <ContactLink />.</p>
          </Item>
        </Section>
      </div>

      <footer className="text-center py-8 text-gray-400 text-sm border-t">
        <Link href="/" className="hover:text-indigo-600 transition">← Back to landr.fyi</Link>
      </footer>
    </main>
  );
}
