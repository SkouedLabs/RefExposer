// Remark plugin for the documentation site.
//
// The pages under docs/ link to files that live outside docs/ (the README, the changelog, the contributing
// guide, the workflows, the sample configuration). Those files are not part of the site, so a link to one of
// them is rewritten to the same file on GitHub, on the default branch. Every other link is left as written.

const path = require('path');

const DOCS_DIR = path.resolve(__dirname, '..', '..', 'docs');
const BLOB = 'https://github.com/skouedlabs/RefExposer/blob/main/';

function visit(node, fn) {
  fn(node);
  if (node.children) {
    node.children.forEach((child) => visit(child, fn));
  }
}

module.exports = function rewriteOutsideLinks() {
  return (tree, file) => {
    if (!file.path) {
      return;
    }
    // Folder of the page, relative to docs/, with forward slashes: '.' for the top level
    const pageDir = path.posix.dirname(path.relative(DOCS_DIR, file.path).split(path.sep).join('/'));

    visit(tree, (node) => {
      if (node.type !== 'link' || !node.url || !node.url.startsWith('../')) {
        return;
      }
      const [target, ...rest] = node.url.split('#');
      const hash = rest.length ? `#${rest.join('#')}` : '';
      const insideDocs = path.posix.normalize(path.posix.join(pageDir, target));
      if (!insideDocs.startsWith('..')) {
        return; // a page or an asset of the site
      }
      // Back to the path from the repository root: docs/ is one level below it
      const repoPath = path.posix.normalize(path.posix.join('docs', pageDir, target));
      node.url = `${BLOB}${repoPath}${hash}`;
    });
  };
};
