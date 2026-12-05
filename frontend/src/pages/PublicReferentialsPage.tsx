import { Alert, Anchor, Box, Button, Code, Flex, Group, Loader, Paper, ScrollArea, Stack, Table, Text, Title } from '@mantine/core';
import { IconAlertCircle, IconArrowLeft } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useBranding } from '../api/hooks';
import type { PublicReferential } from '../api/types';
import { BrandLogo } from '../components/Brand';

// Referentials readable without an account, at /public and /public/:id. Shown with or without a signed-in account.

const enc = encodeURIComponent;
const SAMPLE_ROWS = 20;

export default function PublicReferentialsPage() {
  const { id } = useParams();
  const { data: branding } = useBranding();
  const base = `${window.location.origin}/api/public/referentials`;
  const list = useQuery({ queryKey: ['public-referentials'], queryFn: api.publicReferentials, retry: false });

  return (
    <Box mih="100vh" style={{ background: 'var(--app-subtle-bg)' }}>
      <Flex
        justify="space-between"
        align="center"
        px="lg"
        py="sm"
        style={{ borderBottom: '1px solid var(--mantine-color-default-border)', background: 'var(--mantine-color-body)' }}
      >
        <Flex align="center" gap={10}>
          <BrandLogo size={28} />
          <Text fw={700} size="sm">
            {branding?.title ?? 'RefExposer'}
          </Text>
          <Text size="sm" c="dimmed">
            · Public referentials
          </Text>
        </Flex>
        <Button component={Link} to="/" variant="subtle" size="compact-sm">
          Sign in
        </Button>
      </Flex>
      <Box maw={1000} mx="auto" p="lg">
        {id ? <Detail id={id} base={base} /> : <List data={list.data} error={list.error} isLoading={list.isLoading} base={base} />}
      </Box>
    </Box>
  );
}

function Unavailable({ error, what }: { error: unknown; what: string }) {
  // 404 is what the API answers while the public API is switched off
  const off = (error as { status?: number }).status === 404;
  return (
    <Alert color="orange" icon={<IconAlertCircle size={18} />}>
      {off ? 'The public API is not enabled on this instance.' : `${what} could not be loaded.`}
    </Alert>
  );
}

/** How to use the API without an account: what a guest needs to start, with commands ready to copy. */
function ApiHelp({ base, id }: { base: string; id?: string }) {
  const url = `${base}/${id ? enc(id) : '{id}'}`;
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="xs">
        <Title order={5}>Use the API as a guest</Title>
        <Text size="sm">
          No account and no token: call the URLs below directly. Everything is read-only, and the number of requests per minute is limited
          (over the limit, the answer is <Code>429</Code> with a <Code>Retry-After</Code> header telling when to retry).
        </Text>
        <Code block>
          {[
            `# Public referentials`,
            `curl "${base}"`,
            id ? `\n# This referential` : `\n# One referential, its columns and freshness`,
            `curl "${url}"`,
            `\n# Rows: limit / offset, sort, full-text search, filters column__operator=value`,
            `curl "${url}/rows?limit=20&offset=0"`,
            `curl "${url}/rows?sort=COLUMN&q=text"`,
            `curl "${url}/rows?COLUMN__eq=value&OTHER__contains=text"`,
            `\n# One precise value, by key`,
            `curl "${url}/lookup/KEY"`,
            `\n# Whole content`,
            `curl -o export.csv "${url}/export?format=csv"`,
          ].join('\n')}
        </Code>
        <Text size="xs" c="dimmed">
          Filter operators: <Code>__eq</Code> <Code>__ne</Code> <Code>__gt</Code> <Code>__gte</Code> <Code>__lt</Code> <Code>__lte</Code>{' '}
          <Code>__contains</Code> <Code>__startswith</Code> <Code>__endswith</Code>. Replace <Code>COLUMN</Code> with a column name listed below.
        </Text>
      </Stack>
    </Paper>
  );
}

function List({ data, error, isLoading, base }: { data?: PublicReferential[]; error: unknown; isLoading: boolean; base: string }) {
  if (isLoading) return <Loader />;
  if (error || !data) return <Unavailable error={error} what="The list" />;
  return (
    <Stack gap="md">
      <Title order={3}>Public referentials</Title>
      {!data.length && (
        <Text size="sm" c="dimmed">
          No referential is public yet.
        </Text>
      )}
      <Box>
        {data.map((r) => (
          <Box key={r.id} py="sm" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
            <Anchor component={Link} to={`/public/${enc(r.id)}`} fw={600}>
              {r.name}
            </Anchor>
            <Text size="sm" c="dimmed">
              {r.description || 'No description.'}
            </Text>
            <Text size="xs" c="dimmed" mt={2}>
              {[r.category, r.row_count != null ? `${r.row_count.toLocaleString()} rows` : null, r.data_updated_at ? `updated ${new Date(r.data_updated_at).toLocaleDateString()}` : null]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Box>
        ))}
      </Box>
      <ApiHelp base={base} id={data[0]?.id} />
    </Stack>
  );
}

function Sample({ id }: { id: string }) {
  const rows = useQuery({
    queryKey: ['public-rows', id],
    queryFn: () => api.publicRows(id, new URLSearchParams({ limit: String(SAMPLE_ROWS) })),
    retry: false,
  });
  if (rows.isLoading) return <Loader size="sm" />;
  if (rows.error || !rows.data) return <Unavailable error={rows.error} what="The content" />;
  const { columns, data } = { columns: rows.data.columns, data: rows.data.rows };
  if (!data.length) return <Text size="sm" c="dimmed">No data yet.</Text>;
  return (
    <Stack gap={4}>
      <Text size="sm" fw={500}>
        Content ({data.length} of {(rows.data.total ?? data.length).toLocaleString()} rows)
      </Text>
      <Paper withBorder radius="md">
        <ScrollArea>
          <Table striped highlightOnHover verticalSpacing={4} fz="xs">
            <Table.Thead>
              <Table.Tr>
                {columns.map((c) => (
                  <Table.Th key={c.name} style={{ whiteSpace: 'nowrap' }}>
                    {c.name}
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.map((row, i) => (
                <Table.Tr key={i}>
                  {columns.map((c) => {
                    const v = row[c.name];
                    return (
                      <Table.Td key={c.name} style={{ whiteSpace: 'nowrap', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)}
                      </Table.Td>
                    );
                  })}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      </Paper>
    </Stack>
  );
}

function Detail({ id, base }: { id: string; base: string }) {
  const detail = useQuery({ queryKey: ['public-referential', id], queryFn: () => api.publicReferential(id), retry: false });

  const back = (
    <Anchor component={Link} to="/public" size="sm">
      <Group gap={4}>
        <IconArrowLeft size={14} />
        All public referentials
      </Group>
    </Anchor>
  );

  if (detail.isLoading) return <Loader />;
  if (detail.error || !detail.data) {
    return (
      <Stack>
        {back}
        <Unavailable error={detail.error} what="This referential" />
      </Stack>
    );
  }
  const r = detail.data;
  return (
    <Stack gap="md">
      {back}
      <Title order={3}>{r.name}</Title>
      {r.description && <Text size="sm">{r.description}</Text>}
      <Text size="sm" c="dimmed">
        {[
          r.category,
          r.license,
          r.row_count != null ? `${r.row_count.toLocaleString()} rows` : null,
          r.version != null ? `version ${r.version}` : null,
          r.data_updated_at ? `updated ${new Date(r.data_updated_at).toLocaleString()}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <Text size="sm">Columns: {r.columns.map((c) => `${c.name} (${c.type})`).join(', ') || '—'}</Text>
      {r.has_data ? <Sample id={r.id} /> : <Text size="sm" c="dimmed">No data has been loaded yet.</Text>}
      <ApiHelp base={base} id={r.id} />
    </Stack>
  );
}
