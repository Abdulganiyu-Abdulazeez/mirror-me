import React from 'react';
import { Link } from 'react-router-dom';

const STEPS = [
  { title: 'Create a link', desc: 'Sign up and make a link with a question. You can have as many links as you want, each with its own question.' },
  { title: 'Share it', desc: 'Copy the link or use Share to post it on WhatsApp, Instagram, Snapchat or anywhere else.' },
  { title: 'People reply anonymously', desc: 'Anyone who opens the link can send a text or a voice note of up to 30 seconds. They do not need an account.' },
  { title: 'Read it in your inbox', desc: 'Messages appear in your inbox within seconds. Download any of them as an image, or save voice notes as audio files.' }
];

const FAQ = [
  { q: 'Do people need an account to send me a message?', a: 'No. Anyone with your link can send a message right away, no sign-up or login.' },
  { q: 'Can I see who sent a message?', a: "No. MirrorMe doesn't store names or accounts for senders, so messages stay anonymous." },
  { q: 'Can I stop receiving messages on a link?', a: 'Yes. Delete the link from your inbox and it stops working immediately.' }
];

const Workflow: React.FC = () => (
  <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 pb-16">
    <h1 className="text-3xl sm:text-4xl font-bold mb-3">How it works</h1>
    <p className="text-muted text-lg mb-10">Four steps, about a minute to set up.</p>

    <ol className="space-y-3">
      {STEPS.map((s, i) => (
        <li key={s.title} className="card p-4 sm:p-5 flex gap-4">
          <span className="w-8 h-8 rounded-lg bg-accent-soft text-accent font-semibold text-sm flex items-center justify-center shrink-0">{i + 1}</span>
          <div>
            <h3 className="font-semibold mb-1 font-sans tracking-normal">{s.title}</h3>
            <p className="text-sm text-muted leading-relaxed">{s.desc}</p>
          </div>
        </li>
      ))}
    </ol>

    <h2 className="text-xl font-bold mt-14 mb-4">Questions</h2>
    <div className="card divide-y divide-line">
      {FAQ.map(f => (
        <details key={f.q} className="group p-4 sm:p-5">
          <summary className="cursor-pointer font-medium list-none flex justify-between gap-4">
            {f.q}
            <span className="text-subtle group-open:rotate-45 transition-transform">+</span>
          </summary>
          <p className="text-sm text-muted mt-2 leading-relaxed">{f.a}</p>
        </details>
      ))}
    </div>

    <div className="mt-12">
      <Link to="/register" className="btn btn-primary h-12 px-6">Create your link</Link>
    </div>
  </main>
);

export default Workflow;
