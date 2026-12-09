// @ts-check
// Documentation site of RefExposer. The pages are the Markdown files of ../docs; this folder only holds the
// site itself (theme, navigation, home page). Build with `npm run build`, preview with `npm start`.

const path = require('path');
const { themes: prismThemes } = require('prism-react-renderer');
const rewriteOutsideLinks = require('./plugins/rewrite-outside-links');

const REPO = 'https://github.com/skouedlabs/RefExposer';

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'RefExposer',
  tagline: 'Expose, monitor and query heterogeneous referentials.',
  favicon: 'img/favicon.svg',

  // Published at https://skouedlabs.github.io/RefExposer/
  url: 'https://skouedlabs.github.io',
  baseUrl: '/RefExposer/',
  organizationName: 'skouedlabs',
  projectName: 'RefExposer',
  trailingSlash: false,

  // A broken link or anchor fails the build, as --strict did with MkDocs
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  onDuplicateRoutes: 'throw',

  // The .md files are CommonMark; .mdx would switch them to MDX
  markdown: {
    format: 'detect',
    hooks: {
      onBrokenMarkdownLinks: 'throw',
    },
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          // The documentation is the docs/ folder at the root of the repository, not a copy of it
          path: path.resolve(__dirname, '../docs'),
          routeBasePath: 'docs',
          sidebarPath: require.resolve('./sidebars.js'),
          // Contributor notes about the screenshots, not a page of the site
          exclude: ['**/screenshots/README.md'],
          // Links to files outside docs/ (README, CHANGELOG, workflows...) go to GitHub
          beforeDefaultRemarkPlugins: [rewriteOutsideLinks],
          editUrl: ({ docPath }) => `${REPO}/edit/main/docs/${docPath}`,
        },
        // A blog is not needed; the home page is src/pages/index.js
        blog: false,
        theme: {
          customCss: require.resolve('./src/css/custom.css'),
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      image: 'img/logo.svg',
      colorMode: {
        respectPrefersColorScheme: true,
      },
      navbar: {
        title: 'RefExposer',
        logo: {
          alt: 'RefExposer logo',
          src: 'img/logo.svg',
        },
        items: [
          { to: '/docs/install', label: 'Get started', position: 'left' },
          { to: '/docs/tour', label: 'Tour', position: 'left' },
          { to: '/docs/deployment', label: 'Deployment', position: 'left' },
          { to: '/docs/api', label: 'API', position: 'left' },
          { to: '/docs/', label: 'Documentation', position: 'left', activeBaseRegex: '^/docs/' },
          { href: REPO, label: 'GitHub', position: 'right' },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {
            title: 'Documentation',
            items: [
              { label: 'Getting started', to: '/docs/install' },
              { label: 'Deployment', to: '/docs/deployment' },
              { label: 'Security', to: '/docs/security' },
            ],
          },
          {
            title: 'Project',
            items: [
              { label: 'Changelog', href: `${REPO}/blob/main/CHANGELOG.md` },
              { label: 'Contributing', href: `${REPO}/blob/main/CONTRIBUTING.md` },
              { label: 'Security policy', href: `${REPO}/blob/main/SECURITY.md` },
            ],
          },
          {
            title: 'Code',
            items: [
              { label: 'GitHub', href: REPO },
              { label: 'Licence (Apache-2.0)', href: `${REPO}/blob/main/LICENSE` },
            ],
          },
        ],
        copyright: `Apache-2.0 · © SkouedLabs`,
      },
      prism: {
        theme: prismThemes.github,
        darkTheme: prismThemes.dracula,
        additionalLanguages: ['bash', 'ini', 'yaml', 'nginx', 'sql', 'python', 'json', 'docker'],
      },
    }),
};

module.exports = config;
