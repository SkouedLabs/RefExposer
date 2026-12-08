import {
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Code,
  CopyButton,
  Flex,
  Group,
  Loader,
  Modal,
  Paper,
  Progress,
  RingProgress,
  ScrollArea,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
  Tooltip,
  ActionIcon,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconAlertCircle, IconArrowLeft, IconCheck, IconCode, IconCopy, IconDatabase, IconTable, IconChartBar } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useBranding } from '../api/hooks';
import type { PublicQuality, PublicReferential } from '../api/types';
import { BrandLogo } from '../components/Brand';

// Referentials readable without an account, at /public and /public/:id. Shown with or without a signed-in account.

const enc = encodeURIComponent;
const SAMPLE_ROWS = 25;
const OPERATORS = ['__eq', '__ne', '__gt', '__gte', '__lt', '__lte', '__contains', '__startswith', '__endswith'];

const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString());
const fmtDate = (s: string | null | undefined, time = false) =>
  s ? new Date(s).toLocaleString(undefined, time ? undefined : { dateStyle: 'medium' }) : '—';

const STATUS_COLOR: Record<string, string> = { ok: 'teal', warning: 'yellow', failed: 'red' };

export default function PublicReferentialsPage() {
  const { id } = useParams();
  const { data: branding } = useBranding();
  const base = `${window.location.origin}/api/public/referentials`;
  const [apiOpen, apiGuide] = useDisclosure(false);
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
        <Group gap="xs" wrap="nowrap">
          <Button variant="light" size="compact-sm" leftSection={<IconCode size={14} />} onClick={apiGuide.open}>
            API
          </Button>
          <Button component={Link} to="/" variant="subtle" size="compact-sm">
            Sign in
          </Button>
        </Group>
      </Flex>

      <Box maw={1040} mx="auto" p="lg">
        {id ? <Detail id={id} onApi={apiGuide.open} /> : <List data={list.data} error={list.error} isLoading={list.isLoading} />}
      </Box>

      <ApiGuide opened={apiOpen} onClose={apiGuide.close} base={base} id={id} />
    </Box>
  );
}

function Unavailable({ error, what }: { error: unknown; what: string }) {
  // 404 is what the API answers while the public API is switched off
  const off = (error as { status?: number })?.status === 404;
  return (
    <Alert color="orange" icon={<IconAlertCircle size={18} />}>
      {off ? 'The public API is not enabled on this instance.' : `${what} could not be loaded.`}
    </Alert>
  );
}

function QualityBadge({ quality }: { quality: PublicQuality | null }) {
  if (!quality || quality.score == null || !quality.status) return null;
  return (
    <Badge variant="light" color={STATUS_COLOR[quality.status] ?? 'gray'} size="md" radius="sm">
      Quality {quality.score}/100
    </Badge>
  );
}

function List({ data, error, isLoading }: { data?: PublicReferential[]; error: unknown; isLoading: boolean }) {
  if (isLoading) return <Loader />;
  if (error || !data) return <Unavailable error={error} what="The list" />;
  return (
    <Stack gap="lg">
      <Box>
        <Title order={2} fw={600}>
          Public referentials
        </Title>
        <Text size="sm" c="dimmed" mt={4}>
          Open data, readable by anyone without an account. Use the API button to query them from a script or a terminal.
        </Text>
      </Box>
      {!data.length ? (
        <Paper withBorder p="xl" radius="lg" ta="center">
          <Text size="sm" c="dimmed">
            No referential is public yet.
          </Text>
        </Paper>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          {data.map((r) => (
            <Paper
              key={r.id}
              component={Link}
              to={`/public/${enc(r.id)}`}
              withBorder
              radius="lg"
              p="lg"
              style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <Text fw={600} lineClamp={1}>
                  {r.name}
                </Text>
                <QualityBadge quality={r.quality} />
              </Group>
              <Text size="sm" c="dimmed" lineClamp={2} mih={40}>
                {r.description || 'No description.'}
              </Text>
              <Group gap={6} mt="auto">
                {r.category && (
                  <Badge variant="outline" color="gray" size="sm">
                    {r.category}
                  </Badge>
                )}
                <Text size="xs" c="dimmed">
                  {r.row_count != null ? `${fmt(r.row_count)} rows` : 'no data yet'}
                  {r.data_updated_at ? ` · updated ${fmtDate(r.data_updated_at)}` : ''}
                </Text>
              </Group>
            </Paper>
          ))}
        </SimpleGrid>
      )}
    </Stack>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Paper withBorder radius="md" p="sm">
      <Text size="xs" c="dimmed" tt="uppercase" lts={0.4}>
        {label}
      </Text>
      <Text fw={600} size="lg" mt={2}>
        {value}
      </Text>
    </Paper>
  );
}

function Sample({ id, total }: { id: string; total: number | null }) {
  const rows = useQuery({
    queryKey: ['public-rows', id],
    queryFn: () => api.publicRows(id, new URLSearchParams({ limit: String(SAMPLE_ROWS) })),
    retry: false,
  });
  if (rows.isLoading) return <Loader size="sm" />;
  if (rows.error || !rows.data) return <Unavailable error={rows.error} what="The content" />;
  const { columns, rows: data } = rows.data;
  if (!data.length) return <Text size="sm" c="dimmed">No data yet.</Text>;
  return (
    <Stack gap="xs">
      <Text size="xs" c="dimmed">
        First {data.length} of {fmt(total ?? rows.data.total ?? data.length)} rows. The API returns the rest, with filters and search.
      </Text>
      <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
        <ScrollArea type="auto" h={Math.min(480, 40 + data.length * 34)}>
          <Table striped highlightOnHover verticalSpacing={6} fz="sm" miw="100%">
            <Table.Thead style={{ position: 'sticky', top: 0, background: 'var(--mantine-color-body)', zIndex: 1 }}>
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
                        {v == null ? <Text span c="dimmed">—</Text> : typeof v === 'object' ? JSON.stringify(v) : String(v)}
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

function QualityPanel({ quality }: { quality: PublicQuality | null }) {
  if (!quality || quality.score == null) {
    return <Text size="sm" c="dimmed">No quality rules are set for this referential, or they have not run yet.</Text>;
  }
  const color = STATUS_COLOR[quality.status ?? 'ok'] ?? 'gray';
  const passing = quality.checks.filter((c) => c.ok).length;
  return (
    <Stack gap="md">
      <Group gap="lg" wrap="nowrap">
        <RingProgress
          size={96}
          thickness={9}
          roundCaps
          sections={[{ value: quality.score, color }]}
          label={<Text ta="center" fw={700} size="sm">{quality.score}</Text>}
        />
        <Box>
          <Text fw={600}>
            {passing} of {quality.checks.length} checks passing
          </Text>
          <Text size="sm" c="dimmed">
            Checked {fmtDate(quality.checked_at, true)}
            {quality.rows != null ? ` on ${fmt(quality.rows)} rows` : ''}
            {quality.sampled ? ' (sample of the rows)' : ''}
          </Text>
        </Box>
      </Group>
      {quality.checks.length > 0 && (
        <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
          <Table verticalSpacing={8} fz="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Rule</Table.Th>
                <Table.Th>Column</Table.Th>
                <Table.Th w={180}>Pass rate</Table.Th>
                <Table.Th>Result</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {quality.checks.map((c, i) => (
                <Table.Tr key={i}>
                  <Table.Td>{c.name}</Table.Td>
                  <Table.Td>
                    <Code>{c.column ?? '—'}</Code>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={8} wrap="nowrap">
                      <Progress value={c.pass_pct ?? 0} color={c.ok ? 'teal' : c.severity === 'error' ? 'red' : 'yellow'} size="sm" w={100} />
                      <Text size="xs" c="dimmed">
                        {c.pass_pct != null ? `${c.pass_pct.toFixed(1)} %` : '—'}
                      </Text>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    {c.ok ? (
                      <Badge color="teal" variant="light" size="sm">
                        pass
                      </Badge>
                    ) : (
                      <Badge color={c.severity === 'error' ? 'red' : 'yellow'} variant="light" size="sm">
                        {c.severity === 'error' ? 'fail' : 'warning'}
                      </Badge>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Paper>
      )}
    </Stack>
  );
}

function Detail({ id, onApi }: { id: string; onApi: () => void }) {
  const detail = useQuery({ queryKey: ['public-referential', id], queryFn: () => api.publicReferential(id), retry: false });

  const back = (
    <Anchor component={Link} to="/public" size="sm">
      <Group gap={4} wrap="nowrap">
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
    <Stack gap="lg">
      {back}

      <Flex justify="space-between" align="flex-start" gap="md" wrap="wrap">
        <Box maw={700}>
          <Group gap="xs" mb={6}>
            {r.category && (
              <Badge variant="light" color="gray">
                {r.category}
              </Badge>
            )}
            {r.license && (
              <Badge variant="outline" color="gray">
                {r.license}
              </Badge>
            )}
            <QualityBadge quality={r.quality} />
          </Group>
          <Title order={2} fw={600}>
            {r.name}
          </Title>
          {r.description && (
            <Text size="sm" c="dimmed" mt={6}>
              {r.description}
            </Text>
          )}
        </Box>
        <Button variant="light" leftSection={<IconCode size={16} />} onClick={onApi}>
          Query with the API
        </Button>
      </Flex>

      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
        <Stat label="Rows" value={fmt(r.row_count)} />
        <Stat label="Columns" value={String(r.columns.length)} />
        <Stat label="Version" value={r.version != null ? `v${r.version}` : '—'} />
        <Stat label="Updated" value={fmtDate(r.data_updated_at)} />
      </SimpleGrid>

      {r.has_data ? (
        <Tabs defaultValue="data" variant="outline" radius="md">
          <Tabs.List>
            <Tabs.Tab value="data" leftSection={<IconTable size={14} />}>
              Data
            </Tabs.Tab>
            <Tabs.Tab value="columns" leftSection={<IconDatabase size={14} />}>
              Columns
            </Tabs.Tab>
            <Tabs.Tab value="quality" leftSection={<IconChartBar size={14} />}>
              Quality
            </Tabs.Tab>
          </Tabs.List>
          <Box pt="md">
            <Tabs.Panel value="data">
              <Sample id={r.id} total={r.row_count} />
            </Tabs.Panel>
            <Tabs.Panel value="columns">
              <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
                <Table verticalSpacing={6} fz="sm">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Column</Table.Th>
                      <Table.Th>Type</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {r.columns.map((c) => (
                      <Table.Tr key={c.name}>
                        <Table.Td>
                          <Code>{c.name}</Code>
                        </Table.Td>
                        <Table.Td c="dimmed">{c.type || '—'}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Paper>
            </Tabs.Panel>
            <Tabs.Panel value="quality">
              <QualityPanel quality={r.quality} />
            </Tabs.Panel>
          </Box>
        </Tabs>
      ) : (
        <Paper withBorder p="xl" radius="lg" ta="center">
          <Text size="sm" c="dimmed">
            No data has been loaded yet.
          </Text>
        </Paper>
      )}
    </Stack>
  );
}

/** One command of the guide, with a copy button: the commands are what a guest actually needs. */
function Snippet({ code }: { code: string }) {
  return (
    <Box pos="relative">
      <Code block fz="xs" pr={40}>
        {code}
      </Code>
      <CopyButton value={code} timeout={1500}>
        {({ copied, copy }) => (
          <Tooltip label={copied ? 'Copied' : 'Copy'} position="left">
            <ActionIcon variant="subtle" color={copied ? 'teal' : 'gray'} onClick={copy} aria-label="Copy" style={{ position: 'absolute', top: 6, right: 6 }}>
              {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
            </ActionIcon>
          </Tooltip>
        )}
      </CopyButton>
    </Box>
  );
}

function Step({ title, text, code }: { title: string; text: string; code: string }) {
  return (
    <Stack gap={6}>
      <Text size="sm" fw={600}>
        {title}
      </Text>
      <Text size="xs" c="dimmed">
        {text}
      </Text>
      <Snippet code={code} />
    </Stack>
  );
}

/** The API guide, opened from the API button of the header: no account, no token, read-only. */
function ApiGuide({ opened, onClose, base, id }: { opened: boolean; onClose: () => void; base: string; id?: string }) {
  const ref = id ? `${base}/${enc(id)}` : `${base}/REFERENTIAL_ID`;
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={600}>Public API</Text>} size="lg" radius="lg">
      <Stack gap="lg">
        <Text size="sm">
          Public referentials are read with plain HTTP GET requests. No account and no token: the URLs below work from a terminal, a
          script, or a spreadsheet tool. Everything is read-only.
        </Text>

        <Paper withBorder p="sm" radius="md">
          <Text size="xs" c="dimmed" tt="uppercase" lts={0.4}>
            Base URL
          </Text>
          <Group justify="space-between" wrap="nowrap" gap="xs" mt={4}>
            <Text size="sm" ff="monospace" style={{ wordBreak: 'break-all' }}>
              {base}
            </Text>
            <CopyButton value={base} timeout={1500}>
              {({ copied, copy }) => (
                <Button size="compact-xs" variant="subtle" onClick={copy} leftSection={copied ? <IconCheck size={12} /> : <IconCopy size={12} />}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              )}
            </CopyButton>
          </Group>
        </Paper>

        <Step title="List the referentials" text="Id, name, columns and row count of each public referential." code={`curl "${base}"`} />
        <Step
          title="Describe one referential"
          text="Columns with their types, row count, last update and quality score."
          code={`curl "${ref}"`}
        />
        <Step
          title="Read rows"
          text="limit and offset page through the data (up to 1000 rows per request). sort, q (full-text search) and column filters combine."
          code={[
            `curl "${ref}/rows?limit=50&offset=0"`,
            `curl "${ref}/rows?sort=COLUMN&limit=50"`,
            `curl "${ref}/rows?q=text"`,
            `curl "${ref}/rows?COLUMN__contains=text&OTHER__gte=10"`,
          ].join('\n')}
        />
        <Step
          title="Look up one exact value"
          text="Returns the record whose key matches. Use the key column of the referential."
          code={`curl "${ref}/lookup/KEY"`}
        />
        <Step
          title="Export the whole content"
          text="Formats: csv, json, jsonl, parquet, xlsx. Add limit=N to cap the number of rows."
          code={`curl -o export.csv "${ref}/export?format=csv"`}
        />

        <Stack gap={6}>
          <Text size="sm" fw={600}>
            Filters
          </Text>
          <Text size="xs" c="dimmed">
            Write <Code>column=value</Code> for equality, or <Code>column__operator=value</Code>. Operators:
          </Text>
          <Group gap={6}>
            {OPERATORS.map((op) => (
              <Badge key={op} variant="outline" color="gray" size="sm" radius="sm" ff="monospace">
                {op}
              </Badge>
            ))}
          </Group>
        </Stack>

        <Alert color="gray" variant="light" icon={<IconAlertCircle size={16} />}>
          <Text size="xs">
            Requests are rate limited per visitor. Over the limit, the API answers <Code>429</Code> with a <Code>Retry-After</Code> header:
            wait that many seconds before retrying.
          </Text>
        </Alert>

        <Text size="xs" c="dimmed">
          Replace <Code>COLUMN</Code> and <Code>KEY</Code> with a column name and a value from the referential.
        </Text>
      </Stack>
    </Modal>
  );
}
