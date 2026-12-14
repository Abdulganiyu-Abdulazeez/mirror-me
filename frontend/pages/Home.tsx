import React from 'react';
import { Link } from 'react-router-dom';
import { Link2, MessageCircle, Download } from 'lucide-react';

const STEPS = [
  { icon: Link2, title: 'Make a link', desc: 'Pick a question, like "What was your first impression of me?"' },
  { icon: MessageCircle, title: 'Share it anywhere', desc: 'Friends reply with text or a voice note. No sign-up, no names.' },
  { icon: Download, title: 'Read and post', desc: 'Messages land in your inbox. Turn any of them into an image for your story.' }
];

const Home: React.FC = () => (
  <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-28 sm:pt-36 pb-16">
    <section className="max-w-2xl">
      <h1 className="text-4xl sm:text-6xl font-bold leading-[1.05]">
        Find out what people <span className="text-accent">really</span> think of you.
      </h1>
      <p className="text-lg text-muted mt-5 max-w-xl">
        Share one link. Get honest, anonymous messages and voice notes from anyone, no account needed on their side.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 mt-8">
        <Link to="/register" className="btn btn-primary h-12 px-6">Create your link</Link>
        <Link to="/login" className="btn btn-secondary h-12 px-6">I have an account</Link>
      </div>
    </section>

    <section className="grid sm:grid-cols-3 gap-3 mt-20 sm:mt-28">
      {STEPS.map(({ icon: Icon, title, desc }, i) => (
        <div key={title} className="card p-5">
          <div className="flex items-center justify-between mb-6">
            <Icon className="w-5 h-5 text-accent" />
            <span className="text-xs text-subtle tabular-nums">0{i + 1}</span>
          </div>
          <h3 className="font-semibold text-lg mb-1">{title}</h3>
          <p className="text-sm text-muted leading-relaxed">{desc}</p>
        </div>
      ))}
    </section>
  </main>
);

export default Home;
