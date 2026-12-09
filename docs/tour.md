# A tour of the interface

The screens of a RefExposer instance, taken on a throwaway instance that held only public referentials.
Each screen is described in the page that covers it.

## Dashboard

![Dashboard](screenshots/dashboard.png)

Every referential with its freshness, volume, owner and visibility.

## Explorer

![Explorer](screenshots/explorer.png)

Typed filters per column, with the schema, the profile and the changes beside them. See
[formats, options and transformations](formats.md).

## Search

![Search](screenshots/search.png)

Full text plus facets computed from the data, or a list of 10,000 values at once. See
[search, downloads and the API](api.md).

## SQL console

![SQL console](screenshots/sql-console.png)

Read-only DuckDB over the referentials you may read, joins included. See
[internal and unified referentials](internal-and-unified.md).

## API

![API](screenshots/api.png)

Documentation generated from the actual schema, with ready-to-run commands. See
[search, downloads and the API](api.md).

## Alerts

![Alerts](screenshots/alerts.png)

What needs a look: watchdog findings, failed updates, stale data, drifts. See
[alerts and notifications](monitoring.md).
