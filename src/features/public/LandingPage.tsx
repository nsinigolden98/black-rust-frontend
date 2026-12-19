import { BrandMark } from '@/components/BrandMark';
import {Link} from 'react-router-dom';
import {ArrowRight,Compass,Users,Lightbulb,ShieldCheck} from 'lucide-react';

export function LandingPage(){
 return <main className="landing-page">
  <header className="landing-header"><Link to="/" className="landing-brand"><BrandMark className="brand-logo-small" /><span className="brand-wordmark-text">BLACK</span></Link><nav><Link to="/download">Download</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link className="landing-login" to="/login">Sign in</Link><Link className="primary-button" to="/signup">Join BLACK <ArrowRight size={16}/></Link></nav></header>
  <section className="landing-hero"><div className="landing-copy"><p className="eyebrow">THE INNOVATION PLATFORM</p><h1>Build what’s next.<br/><em>Find your people.</em></h1><p>BLACK brings founders, builders, investors and ambitious professionals together to share ideas, build meaningful connections and discover opportunities.</p><div className="landing-actions"><Link className="primary-button" to="/signup">Create your account <ArrowRight size={17}/></Link><Link className="landing-secondary" to="/login">I already have an account</Link></div><div className="landing-trust"><ShieldCheck size={16}/> A space for ideas, people and possibilities.</div></div><div className="landing-art"><div className="landing-orbit landing-orbit-one"/><div className="landing-orbit landing-orbit-two"/><BrandMark className="landing-orb-mark" /><span>INNOVATE · CONNECT · GROW</span></div></section>
  <section className="landing-features"><article><Users/><h2>Find your people</h2><p>Connect with founders, collaborators and professionals who understand what you're building.</p></article><article><Lightbulb/><h2>Discover opportunities</h2><p>Explore funding, jobs, co-founders, accelerators and ways to move ideas forward.</p></article><article><Compass/><h2>Share your journey</h2><p>Publish ideas, join communities and learn from the people building around you.</p></article></section>
 </main>;
}
