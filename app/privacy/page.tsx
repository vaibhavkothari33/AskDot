import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/marketing/legal-page";
import { productConfig } from "@/lib/config";

const name = productConfig.name;

export const metadata: Metadata = {
  title: "Privacy policy",
  description: `What ${name} collects, why, who it is shared with and how long it is kept.`,
  alternates: { canonical: "/privacy" },
};

// Every statement here describes what the code does. Change this page when the behaviour changes.
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="25 November 2026"
      intro={`This explains what ${name} collects when you use it, and what happens to messages that visitors send to an assistant on a business's website.`}
      sections={[
        {
          title: "Who this covers",
          points: [
            "Business users: people who sign in and create assistants.",
            "Visitors: people who chat with an assistant on a business's website. For their messages, that business decides why the assistant is there, and we process the messages to provide it.",
          ],
        },
        {
          title: "What we collect from business users",
          points: [
            "From Google sign-in: your name, email address and profile photo.",
            "Your workspace name and, if you give it, your website address.",
            "What you add to an assistant: its settings, website addresses, uploaded files, written answers, and the text and search data we derive from them.",
            "Usage records: counts of answers, tokens and estimated cost. These hold no message text.",
          ],
        },
        {
          title: "What we collect from website visitors",
          points: [
            "The messages sent to the assistant and its replies.",
            "A random identifier stored in the visitor's own browser, so a conversation can continue. It is not a name or an account.",
            "A scrambled (keyed hash) form of the network address, used only to limit abuse. We do not store the address itself.",
          ],
          paragraphs: ["Please do not type sensitive personal information into a chat."],
        },
        {
          title: "How we use it",
          points: [
            "To run the service: reading your sources, finding relevant passages, writing answers and showing your conversations and usage.",
            "To keep it safe: limiting abuse and fixing faults.",
            "We do not sell personal information and do not use it for advertising.",
          ],
        },
        {
          title: "Companies that process data for us",
          points: [
            "Supabase: database, sign-in and file storage.",
            "OpenAI: turns text into search data and writes answers. The relevant passages from your content and the visitor's question are sent to it.",
            "Inngest: runs background tasks such as reading sources.",
            "Vercel: hosts the website and application, and counts page views (Vercel Web Analytics, without cookies).",
            "Google: sign-in.",
          ],
          paragraphs: [
            "Each has its own privacy terms. They may process data in countries other than yours.",
          ],
        },
        {
          title: "How long we keep it",
          points: [
            "Visitor conversations from your website: deleted after 30 days.",
            "Rate limiting records: deleted after about two days.",
            "Your content: until you delete the source or assistant. Deleting either also removes its uploaded files.",
            "Preview conversations: until you delete the assistant.",
            "Account and usage records: while your account exists, or as the law requires.",
          ],
        },
        {
          title: "Cookies and browser storage",
          points: [
            "A sign-in cookie, needed to keep you signed in.",
            "Your display preference in the dashboard.",
            "On websites with an assistant, the random visitor identifier.",
          ],
          paragraphs: [
            "We do not use advertising or tracking cookies. To see which pages are used, Vercel Web Analytics records page views without cookies; we remove sign-in codes, search terms and record numbers from the page address before it is sent.",
          ],
        },
        {
          title: "Security",
          paragraphs: [
            "Each business's data is separated from every other business's. Uploaded files are stored privately. No online service can promise perfect security.",
          ],
        },
        {
          title: "Your choices and rights",
          paragraphs: [
            <>
              Depending on where you live, you may ask to see, correct, export or delete
              your personal information, or object to how it is used. To close your
              account or make a request, write to <Contact />. Visitors can also ask the
              business whose website they used.
            </>,
          ],
        },
        {
          title: "Children",
          paragraphs: ["The service is meant for businesses, not for children."],
        },
        {
          title: "Changes and contact",
          paragraphs: [
            <>
              We will update the date above when this changes. Questions: <Contact />.
            </>,
          ],
        },
      ]}
    />
  );
}
