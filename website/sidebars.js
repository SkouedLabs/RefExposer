// Navigation of the documentation: the same six sections as the tables of docs/README.md.
// A new page must be listed here, or it is reachable only by its URL.

const GITHUB = 'https://github.com/skouedlabs/RefExposer/blob/main/';

/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  docs: [
    { type: 'doc', id: 'README', label: 'Overview' },
    { type: 'doc', id: 'tour', label: 'Tour' },
    {
      type: 'category',
      label: 'Run it',
      collapsed: false,
      items: ['install', 'deployment', 'configuration', 'architecture'],
    },
    {
      type: 'category',
      label: 'Put data in',
      collapsed: false,
      items: ['referentials', 'formats', 'sources', 'internal-and-unified'],
    },
    {
      type: 'category',
      label: 'Open it to your users',
      collapsed: false,
      items: ['users-and-rights', 'api', 'data-governance', 'investigations'],
    },
    {
      type: 'category',
      label: 'Watch it',
      collapsed: false,
      items: ['monitoring', 'assistant', 'operations', 'security'],
    },
    {
      type: 'category',
      label: 'Work on it',
      collapsed: false,
      items: [
        'development',
        { type: 'link', label: 'Building from company repositories', href: `${GITHUB}enterprise/README.md` },
      ],
    },
    {
      type: 'category',
      label: 'Project',
      collapsed: true,
      items: [
        { type: 'link', label: 'Changelog', href: `${GITHUB}CHANGELOG.md` },
        { type: 'link', label: 'Contributing', href: `${GITHUB}CONTRIBUTING.md` },
        { type: 'link', label: 'Security policy', href: `${GITHUB}SECURITY.md` },
        { type: 'link', label: 'Code of conduct', href: `${GITHUB}CODE_OF_CONDUCT.md` },
        { type: 'link', label: 'Licence', href: `${GITHUB}LICENSE` },
      ],
    },
  ],
};

module.exports = sidebars;
