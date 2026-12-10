import { ActionIcon, Alert, Autocomplete, Badge, Button, Code, Group, MultiSelect, SegmentedControl, Select, Stack, Switch, Text, TextInput } from '@mantine/core';
import { IconArrowUp, IconPlus, IconTrash } from '@tabler/icons-react';
import type { CombineConfig, DefinitionConfig, FilterCondition } from '../../api/types';
import { fmtNumber } from '../../lib/format';
import { OPERATORS } from '../../lib/filters';

export type CombineCandidate = { id: string; name: string; confidential: boolean; row_count: number | null; columns: string[] };

type Props = {
  draft: DefinitionConfig;
  set: <K extends keyof DefinitionConfig>(k: K, v: DefinitionConfig[K]) => void;
  referentials: CombineCandidate[];
  /** sources: which referentials are combined (Source step) · settings: how they are combined (Reading step) */
  part: 'sources' | 'settings';
};

const EMPTY: CombineConfig = { mode: 'union' };

/** Fields of a unified referential: the referentials it is built from, and how they are combined. */
export default function CombineFields({ draft, set, referentials, part }: Props) {
  const combine = draft.combine ?? EMPTY;
  const ids = (draft.source.referentials ?? []).filter(Boolean);
  const enrich = combine.mode === 'enrich';
  const filtered = combine.mode === 'filter';
  const byId = new Map(referentials.map((r) => [r.id, r]));
  const columnsOf = (id: string) => byId.get(id)?.columns ?? [];

  const setCombine = (patch: Partial<CombineConfig>) => set('combine', { ...combine, ...patch });
  // The referentials live in the source; `combine` only says how they are put together
  const setIds = (next: string[]) => set('source', { ...draft.source, referentials: next });
  const promote = (id: string) => setIds([id, ...ids.filter((x) => x !== id)]);
  const setColumns = (id: string, columns: string[]) =>
    setCombine({ columns: { ...(combine.columns ?? {}), [id]: columns } });

  // Union with named result columns: each one is read from a column of each referential (see combine.mapping)
  const mapping = combine.mapping ?? {};
  const setMapping = (next: Record<string, Record<string, string>>) => setCombine({ mapping: next });
  const renameTarget = (from: string, to: string) =>
    setMapping(Object.fromEntries(Object.entries(mapping).map(([k, v]) => [k === from ? to : k, v])));
  const addTarget = () => {
    let name = 'column';
    for (let n = 2; name in mapping; n++) name = `column_${n}`;
    setMapping({ ...mapping, [name]: {} });
  };
  const dropTarget = (target: string) => setMapping(Object.fromEntries(Object.entries(mapping).filter(([k]) => k !== target)));
  const setSource = (target: string, id: string, column: string) =>
    setMapping({ ...mapping, [target]: { ...mapping[target], [id]: column } });

  // Filters: conditions each referential's rows must meet before they are put together (see combine.filters)
  const filters = combine.filters ?? {};
  const setFilters = (next: Record<string, FilterCondition[]>) => setCombine({ filters: next });
  const setCondition = (id: string, i: number, patch: Partial<FilterCondition>) =>
    setFilters({ ...filters, [id]: (filters[id] ?? []).map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const dropCondition = (id: string, i: number) =>
    setFilters({ ...filters, [id]: (filters[id] ?? []).filter((_, j) => j !== i) });
  const addCondition = (id: string) =>
    setFilters({ ...filters, [id]: [...(filters[id] ?? []), { column: '', op: 'eq', value: '' }] });
  const operatorOptions = Object.entries(OPERATORS).map(([value, o]) => ({ value, label: o.label }));

  const options = referentials
    .filter((r) => r.id !== draft.id)
    .map((r) => ({
      value: r.id,
      label: `${r.name} (${r.id})${r.row_count ? ` · ${fmtNumber(r.row_count)} rows` : ''}${r.confidential ? ' · confidential' : ''}`,
    }));
  const base = ids[0];
  const confidentialSource = ids.find((id) => byId.get(id)?.confidential);

  if (part === 'sources') {
    return (
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          Build one referential from the published data of several others: put their rows together (<b>union</b>, e.g. the same
          kind of list maintained by two teams), or add the columns of the others to the rows of the first one
          (<b>enrichment</b>). It is rebuilt automatically whenever one of its sources publishes a new version.
        </Text>
        <SegmentedControl
          value={combine.mode}
          onChange={(v) => {
            const mode = v as CombineConfig['mode'];
            setCombine({ mode });
            // A filtered referential reads exactly one referential: keep the first one chosen
            if (mode === 'filter' && ids.length > 1) setIds(ids.slice(0, 1));
          }}
          data={[
            { value: 'union', label: 'Union (add the rows)' },
            { value: 'enrich', label: 'Enrichment (add the columns)' },
            { value: 'filter', label: 'Filtered (keep some rows)' },
          ]}
          w="fit-content"
        />
        <MultiSelect
          label="Referentials"
          description={
            enrich
              ? 'The first one gives the rows; the others add their columns.'
              : filtered
                ? 'The one whose rows are kept under the conditions set in the next step.'
                : 'Their rows are put together; columns are matched by name.'
          }
          placeholder={options.length ? 'Choose the referentials' : 'No referential published yet'}
          data={options}
          value={ids}
          onChange={setIds}
          maxValues={filtered ? 1 : undefined}
          searchable
          required
        />
        {ids.length > 0 && (
          <Group gap={6}>
            {ids.map((id, i) => (
              <Badge
                key={id}
                variant={enrich && i === 0 ? 'filled' : 'light'}
                tt="none"
                size="lg"
                rightSection={
                  enrich && i > 0 ? (
                    <IconArrowUp size={12} style={{ cursor: 'pointer' }} onClick={() => promote(id)} aria-label={`Use ${id} as the base`} />
                  ) : undefined
                }
              >
                {i + 1}. {id}
                {enrich && i === 0 ? ' (rows)' : ''}
              </Badge>
            ))}
            {enrich && ids.length > 1 && (
              <Text size="xs" c="dimmed">
                Use the arrow to make a referential the one that gives the rows.
              </Text>
            )}
          </Group>
        )}
        {confidentialSource && !draft.confidential && (
          <Alert color="orange" p="sm">
            <Text size="sm">
              <Code>{confidentialSource}</Code> is confidential: tick <b>Confidential</b> at the Description step, otherwise the
              referential is refused (its data would be published unencrypted).
            </Text>
          </Alert>
        )}
      </Stack>
    );
  }

  return (
    <Stack gap="sm">
      <Text size="sm" fw={500}>
        {enrich ? 'Enrichment' : filtered ? 'Filter' : 'Union'} of {ids.join(', ') || 'no referential yet'}
      </Text>
      {enrich ? (
        <>
          <Autocomplete
            label="Join column"
            description={`Value shared by the referentials. Empty: the key of this referential${draft.key ? ` (${draft.key})` : ''}.`}
            placeholder={draft.key || 'e.g. hostname'}
            data={columnsOf(base)}
            value={combine.on ?? ''}
            onChange={(v) => setCombine({ on: v || null })}
          />
          {ids.slice(1).map((id) => (
            <Group key={id} align="flex-end" gap="xs" wrap="nowrap">
              <Autocomplete
                size="xs"
                style={{ flex: 1 }}
                label={`Column of ${id} to join on`}
                description="Only when it is not named like the join column."
                placeholder={combine.on || draft.key || 'same name'}
                data={columnsOf(id)}
                value={combine.join_on?.[id] ?? ''}
                onChange={(v) => setCombine({ join_on: { ...(combine.join_on ?? {}), [id]: v } })}
              />
              <MultiSelect
                size="xs"
                style={{ flex: 1 }}
                label={`Columns taken from ${id}`}
                description="All of them when empty."
                data={columnsOf(id)}
                value={combine.columns?.[id] ?? []}
                onChange={(v) => setColumns(id, v)}
                searchable
                clearable
              />
            </Group>
          ))}
          <Switch
            size="xs"
            label="Name the added columns <referential>_<column>"
            description="Switch it off to keep their own names; two referentials must then not share a column name."
            checked={combine.prefix !== false}
            onChange={(e) => setCombine({ prefix: e.currentTarget.checked })}
          />
        </>
      ) : (
        <>
          {!filtered && (
            <TextInput
              label="Column recording the source (optional)"
              description="Added to every row with the identifier of the referential it comes from."
              placeholder="_source"
              value={combine.source_column ?? ''}
              onChange={(e) => setCombine({ source_column: e.currentTarget.value || null })}
              w={320}
            />
          )}
          <Text size="sm" fw={500} mt="xs">
            Result columns
          </Text>
          <Text size="xs" c="dimmed">
            Empty: the columns of the same name are put together. Otherwise, name each column of the result and choose, for each
            referential, the column that holds it (a referential left empty gives empty values for it).
          </Text>
          {Object.entries(mapping).map(([target, sources]) => (
            <Group key={target} align="flex-end" gap="xs" wrap="wrap">
              <TextInput
                size="xs"
                label="Column"
                value={target}
                onChange={(e) => renameTarget(target, e.currentTarget.value)}
                w={160}
              />
              {ids.map((id) => (
                <Autocomplete
                  key={id}
                  size="xs"
                  style={{ flex: 1, minWidth: 160 }}
                  label={id}
                  placeholder="empty"
                  data={columnsOf(id)}
                  value={sources[id] ?? ''}
                  onChange={(v) => setSource(target, id, v)}
                />
              ))}
              <ActionIcon variant="subtle" color="red" aria-label={`Remove ${target}`} onClick={() => dropTarget(target)}>
                <IconTrash size={16} />
              </ActionIcon>
            </Group>
          ))}
          <Button size="xs" variant="light" leftSection={<IconPlus size={14} />} onClick={addTarget} w="fit-content" disabled={ids.length === 0}>
            Add a result column
          </Button>

          <Text size="sm" fw={500} mt="xs">
            Rows kept
          </Text>
          <Text size="xs" c="dimmed">
            Conditions applied to each referential's rows before they are put together. Empty: all the rows are kept.
          </Text>
          {ids.map((id) => (
            <Stack key={id} gap={4}>
              <Text size="xs" fw={500}>
                {id}
              </Text>
              {(filters[id] ?? []).map((cond, i) => (
                <Group key={i} align="flex-end" gap="xs" wrap="wrap">
                  <Autocomplete
                    size="xs"
                    label="Column"
                    data={columnsOf(id)}
                    value={cond.column}
                    onChange={(v) => setCondition(id, i, { column: v })}
                    w={180}
                  />
                  <Select
                    size="xs"
                    label="Condition"
                    data={operatorOptions}
                    value={cond.op}
                    onChange={(v) => v && setCondition(id, i, { op: v })}
                    allowDeselect={false}
                    w={220}
                  />
                  <TextInput
                    size="xs"
                    label="Value"
                    description={OPERATORS[cond.op]?.hint}
                    value={cond.value}
                    disabled={!!OPERATORS[cond.op]?.noValue}
                    onChange={(e) => setCondition(id, i, { value: e.currentTarget.value })}
                    style={{ flex: 1, minWidth: 200 }}
                  />
                  <ActionIcon variant="subtle" color="red" aria-label={`Remove condition on ${id}`} onClick={() => dropCondition(id, i)}>
                    <IconTrash size={16} />
                  </ActionIcon>
                </Group>
              ))}
              <Button size="xs" variant="subtle" leftSection={<IconPlus size={14} />} onClick={() => addCondition(id)} w="fit-content">
                Add a condition
              </Button>
            </Stack>
          ))}

          {Object.keys(mapping).length === 0 &&
            ids.map((id) => (
              <MultiSelect
                key={id}
                size="xs"
                label={`Columns taken from ${id}`}
                description="All of them when empty."
                data={columnsOf(id)}
                value={combine.columns?.[id] ?? []}
                onChange={(v) => setColumns(id, v)}
                searchable
                clearable
              />
            ))}
          <Text size="xs" c="dimmed">
            Identical rows are kept as they are: set a key and <b>Deltas</b> is not involved here — to keep one row per key, add a
            SQL transformation such as <Code>{'SELECT DISTINCT ON (code) * FROM {source}'}</Code>.
          </Text>
        </>
      )}
    </Stack>
  );
}
