import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';

const sections = [
  {
    title: 'Run it',
    to: '/docs/install',
    text: 'Getting started, deployment behind nginx or with rootless Podman, every environment variable, and how it all fits together.',
  },
  {
    title: 'Put data in',
    to: '/docs/referentials',
    text: 'Declare a referential from a URL, a Git repository, a folder or a file: CSV, JSON, XML, Excel, Parquet, SQLite and more.',
  },
  {
    title: 'Open it to your users',
    to: '/docs/users-and-rights',
    text: 'Roles, rights per referential, the search and the API, governance, and sign-in with LDAP or OpenID Connect.',
  },
  {
    title: 'Watch it',
    to: '/docs/monitoring',
    text: 'Alerts, notifications, the in-application assistant, operations and the security of the whole thing.',
  },
  {
    title: 'Work on it',
    to: '/docs/development',
    text: 'Running it locally, the tests, how to contribute, and how releases are made.',
  },
  {
    title: 'Project',
    href: 'https://github.com/skouedlabs/RefExposer',
    text: 'The source on GitHub, the changelog, the security policy and the licence.',
  },
];

function Hero() {
  return (
    <header className="rx-hero">
      <img className="rx-hero__logo" src={useBaseUrl('/img/logo.svg')} alt="" aria-hidden="true" />
      <h1 className="rx-hero__title">RefExposer</h1>
      <p className="rx-hero__lead">
        Expose, monitor and query heterogeneous referentials. Declare one once, and it becomes a web explorer, a
        documented REST API, downloads and an SQL table, with the same rights everywhere.
      </p>
      <div className="rx-hero__actions">
        <Link className="rx-button rx-button--primary" to="/docs/install">
          Get started
        </Link>
        <Link className="rx-button" to="/docs/tour">
          Take the tour
        </Link>
        <Link className="rx-button" to="/docs/deployment">
          Deploy it
        </Link>
      </div>
    </header>
  );
}

function Shot() {
  return (
    <figure className="rx-shot">
      <img src={useBaseUrl('/img/dashboard.png')} alt="The dashboard of a RefExposer instance" />
      <figcaption>The dashboard: every referential with its freshness, volume, owner and visibility.</figcaption>
    </figure>
  );
}

function Cards() {
  return (
    <section className="rx-cards">
      {sections.map((s) => {
        const body = (
          <>
            <h2 className="rx-card__title">{s.title}</h2>
            <p className="rx-card__text">{s.text}</p>
          </>
        );
        return s.to ? (
          <Link key={s.title} className="rx-card" to={s.to}>
            {body}
          </Link>
        ) : (
          <a key={s.title} className="rx-card" href={s.href}>
            {body}
          </a>
        );
      })}
    </section>
  );
}

export default function Home() {
  return (
    <Layout title="RefExposer" description="Expose, monitor and query heterogeneous referentials.">
      <main className="rx-home">
        <div className="container">
          <Hero />
          <Shot />
          <h2 className="rx-section-title">Where to start</h2>
          <Cards />
          <p className="rx-footnote">
            The full documentation is in the <Link to="/docs/">documentation</Link>, with every page of each section.
          </p>
        </div>
      </main>
    </Layout>
  );
}
