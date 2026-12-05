import { Alert, Anchor, Box, Button, Code, Flex, Group, Loader, Stack, Text, Title } from '@mantine/core';
import { IconAlertCircle, IconArrowLeft } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useBranding } from '../api/hooks';
import type { PublicReferential } from '../api/types';
import { BrandLogo } from '../components/Brand';

// Referentials readable without an account, at /public and /public/:id. Shown with or without a signed-in account.

const enc = encodeURIComponent;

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
      <Box maw={900} mx="auto" p="lg">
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

function List({ data, error, isLoading, base }: { data?: PublicReferential[]; error: unknown; isLoading: boolean; base: string }) {
  if (isLoading) return <Loader />;
  if (error || !data) return <Unavailable error={error} what="The list" />;
  return (
    <Stack gap="md">
      <Title order={3}>Public referentials</Title>
      {!data.length && <Text size="sm" c="dimmed">No referential is public yet.</Text>}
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
      <Text size="sm" c="dimmed" mt="md">
        API: <Code>{base}</Code>
      </Text>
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
  const url = `${base}/${enc(r.id)}`;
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
      <Text size="sm">
        Columns: {r.columns.map((c) => c.name).join(', ') || '—'}
      </Text>
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Query it from a terminal (no token):
        </Text>
        <Code block>{`curl "${url}/rows?limit=20"\ncurl "${url}/lookup/KEY"\ncurl -o export.csv "${url}/export?format=csv"`}</Code>
      </Stack>
    </Stack>
  );
}
