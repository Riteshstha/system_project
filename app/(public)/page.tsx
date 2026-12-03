import Link from 'next/link';

const services = [
  { number: '01', title: 'Web design & development', description: 'Distinctive, responsive websites built around your business, from landing pages to full web applications.', icon: 'M4 5h16v14H4z M4 9h16 M8 13l-2 2 2 2 M16 13l2 2-2 2', tone: 'coral' },
  { number: '02', title: 'Managed hosting', description: 'Give your website a reliable home with managed infrastructure, HTTPS and backup options.', icon: 'M4 4h16v6H4z M4 14h16v6H4z M7 7h1 M7 17h1 M12 7h5 M12 17h5', tone: 'violet' },
  { number: '03', title: 'Domains & DNS', description: 'Keep your domain and website connected with DNS configuration and assistance from our team.', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c-5 5-5 13 0 18 M12 3c5 5 5 13 0 18', tone: 'blue' },
];
export default function HomePage() {
  return <div className="studio-home">
    <section className="studio-hero studio-wrap">
      <div className="studio-intro">
        <div className="studio-eyebrow"><span/> WEB DESIGN STUDIO · NEPAL</div>
        <h1>Good design.<br/><em>Better business.</em></h1>
        <p>We design, build and look after websites for businesses ready to grow. One friendly team, from your first idea to launch.</p>
        <div className="studio-actions"><Link className="studio-primary" href="/order">Start your project <span>↗</span></Link><Link className="studio-secondary" href="/work">Explore our work <span>→</span></Link></div>
        <div className="studio-proof"><span>✓ Custom-built</span><span>✓ Mobile-ready</span><span>✓ Local support</span></div>
      </div>
      <div className="studio-art" aria-label="Illustrative website design and client portal concept">
        <div className="studio-orbit"/><div className="studio-art-label">ACME / DIGITAL EXPERIENCE <span>01 — 03</span></div>
        <div className="studio-browser"><div className="studio-browser-bar"><i/><i/><i/><span>yourbrand.com</span><b>↗</b></div><div className="studio-demo"><div className="studio-demo-nav"><b>FORMA.</b><span>Studio &nbsp; About &nbsp; Contact</span></div><div className="studio-demo-copy"><small>DESIGNED TO BE DIFFERENT</small><strong>Ideas into<br/>impact.</strong><span>Discover more ↗</span></div><div className="studio-sculpture"><div/><div/><div/></div><div className="studio-demo-bottom">DESIGN WITH PURPOSE <span>01 / 01</span></div></div></div>
        <div className="studio-float"><div className="studio-float-icon">↗</div><div><b>Built for growth</b><small>Design · Hosting · DNS</small></div></div>
        <div className="studio-art-foot">CONCEPT PREVIEW <span>DESIGNED BY ACME</span></div>
      </div>
    </section>
    <div className="studio-strip"><div className="studio-wrap"><span>FROM IDEA TO ONLINE</span><b>Design <i>✳</i></b><b>Development <i>✳</i></b><b>Hosting <i>✳</i></b><b>Support</b></div></div>
    <section className="studio-wrap studio-section" id="services"><div className="studio-section-head"><div><div className="studio-kicker">01 / WHAT WE DO</div><h2>Your website, taken care of.</h2></div><p>From the first idea to launch and beyond, we make building your online presence simpler.</p></div>
      <div className="studio-services">{services.map(s=><article key={s.number} className={`studio-service ${s.tone}`}><div className="studio-service-top"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.icon}/></svg><span>/{s.number}</span></div><h3>{s.title}</h3><p>{s.description}</p><Link href="/pricing">Explore services <span>↗</span></Link></article>)}</div>
    </section>
    <section className="studio-wrap studio-section studio-process"><div><div className="studio-kicker">02 / HOW IT WORKS</div><h2>From idea to<br/>online, together.</h2><p>One accountable team, with clear steps and a dedicated point of contact.</p><Link className="studio-secondary" href="/work">See our approach →</Link></div><div>{[['01','Tell us your vision','Choose a package or request a custom quote.'],['02','We design and build','Collaborate with our team as your website takes shape.'],['03','Launch and grow','Get your site online and discuss ongoing support.']].map(([n,t,d])=><div className="studio-step" key={n}><span>{n}</span><div><h3>{t}</h3><p>{d}</p></div></div>)}</div></section>
    <section className="studio-wrap studio-section"><div className="studio-cta"><div className="studio-kicker">03 / LET’S CREATE SOMETHING</div><h2>Let’s build something together.</h2><p>Find the right package for your business, or tell us what you have in mind.</p><div className="studio-actions"><Link className="studio-primary" href="/pricing">View pricing ↗</Link><Link className="studio-secondary" href="/contact">Talk to us →</Link></div></div></section>
  </div>;
}
