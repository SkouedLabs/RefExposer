"""MkDocs hook for the documentation site.

The pages under docs/ link to files that live outside docs/ (the README, the changelog, the contributing
guide, the workflows, the sample configuration). Those files are not part of the site, so a link to one of
them is rewritten to the same file on GitHub, on the default branch. Everything else is left as written.
"""

import posixpath
import re

BLOB = "https://github.com/skouedlabs/refexposer/blob/main/"
LINK = re.compile(r"\]\((\.\./[^)\s]*)\)")


def on_page_markdown(markdown, page, **kwargs):
    page_dir = posixpath.dirname(page.file.src_uri)

    def rewrite(match):
        target = match.group(1)
        path, sep, anchor = target.partition("#")
        inside_docs = posixpath.normpath(posixpath.join(page_dir, path))
        if not inside_docs.startswith(".."):
            return match.group(0)  # a page or an asset of the site
        repo_path = posixpath.normpath(posixpath.join("docs", page_dir, path))
        return f"]({BLOB}{repo_path}{sep}{anchor})"

    return LINK.sub(rewrite, markdown)
