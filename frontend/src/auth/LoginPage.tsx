import { Alert, Box, Button, Center, Divider, Flex, Group, Paper, PasswordInput, SegmentedControl, Stack, Text, TextInput, Title } from '@mantine/core';
import { IconAlertCircle, IconApi, IconClock, IconKey, IconLock, IconShieldCheck, IconUser, IconWorld } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../api/client';
import { useBranding } from '../api/hooks';
import type { MfaChallenge, MfaEnrolment, Me } from '../api/types';
import { BrandLogo } from '../components/Brand';
import { CodeInput, Enrolment, RecoveryCodes } from '../components/Mfa';
import { createCredential, getAssertion, webauthnSupported } from '../lib/webauthn';
import { useAuth } from './AuthContext';

/** Error sent back by the OpenID Connect callback (?auth_error=...), read once then removed from the URL. */
function takeAuthError(): string | null {
  const params = new URLSearchParams(window.location.search);
  const err = params.get('auth_error');
  if (err) {
    params.delete('auth_error');
    const qs = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  }
  return err;
}

// The RefExposer mark's own gradient (public/logo.svg), used for the wordmark and the accents of the sign-in page.
const BRAND_GRADIENT = 'linear-gradient(100deg, #4263eb, #15aabf)';

// What the product does, in the words a data user would use. It sits on the sign-in page because that is the one
// screen a new team member reads.
const CAPABILITIES: { icon: ReactNode; title: string; body: string }[] = [
  {
    icon: <IconApi size={16} aria-hidden />,
    title: 'Everything is an API',
    body: 'Every referential is queryable by people and tools alike: a documented REST API, read-only SQL, downloads, and an MCP server for AI assistants.',
  },
  {
    icon: <IconLock size={16} aria-hidden />,
    title: 'Sensitive data encrypted and masked',
    body: 'Confidential referentials are encrypted at rest. Personal data is pseudonymized or hidden in every read, and revealing it is audited.',
  },
  {
    icon: <IconShieldCheck size={16} aria-hidden />,
    title: 'Zero trust on access',
    body: 'Each request is checked against the account or token that makes it. A referential you were not granted does not exist for you, and an MCP session never gets more than its owner.',
  },
];

export default function LoginPage() {
  const { setMe, expired } = useAuth();
  const { data: branding } = useBranding();
  const { data: providers } = useQuery({ queryKey: ['providers'], queryFn: api.providers, staleTime: 60_000 });
  // Referentials readable without an account. 404 while the public API is off: then nothing is offered here.
  const { data: publicRefs } = useQuery({ queryKey: ['public-referentials'], queryFn: api.publicReferentials, retry: false, staleTime: 60_000 });
  const publicCount = publicRefs?.length ?? 0;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(() => takeAuthError());
  const [loading, setLoading] = useState(false);
  // Second factor: challenge after the password, enrolment when it is required, recovery codes to keep
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null);
  const [enrolment, setEnrolment] = useState<MfaEnrolment | null>(null);
  const [pending, setPending] = useState<{ me: Me; codes: string[] } | null>(null);

  const attempt = async (fn: () => Promise<void>) => {
    setLoading(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
      if ((err as { status?: number }).status === 401 && challenge && /expired/.test((err as Error).message)) setChallenge(null);
    } finally {
      setLoading(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    attempt(async () => {
      try {
        const res = await api.login(username, password);
        if ('mfa' in res && 'mfa_token' in res) {
          setChallenge(res);
          if (res.mfa === 'setup') setEnrolment(await api.mfaSetup(res.mfa_token));
        } else setMe(res as Me);
      } finally {
        setPassword('');
      }
    });
  };
  const [setupMethod, setSetupMethod] = useState<'totp' | 'webauthn'>('totp');
  const canKey = !!challenge?.webauthn_available && webauthnSupported();
  const useKey = () =>
    attempt(async () => {
      const o = await api.mfaWebauthnOptions(challenge!.mfa_token);
      setMe(await api.mfaWebauthnVerify(challenge!.mfa_token, o.state, await getAssertion(o.options)));
    });
  const registerKey = () =>
    attempt(async () => {
      const o = await api.mfaSetupWebauthnOptions(challenge!.mfa_token);
      const res = await api.mfaSetupWebauthnConfirm(challenge!.mfa_token, o.state, await createCredential(o.options), 'Security key');
      setPending({ me: res, codes: res.recovery_codes });
    });
  const verify = (code: string) => attempt(async () => setMe(await api.mfaVerify(challenge!.mfa_token, code)));
  const confirm = (code: string) =>
    attempt(async () => {
      const res = await api.mfaSetupConfirm(challenge!.mfa_token, code);
      setPending({ me: res, codes: res.recovery_codes });
    });

  const next = `${window.location.pathname}${window.location.search}`;
  // Username / password form: local accounts and / or the LDAP directory
  const showForm = !providers || providers.local || providers.ldap.enabled;
  const oidcUrl = providers?.oidc.enabled ? `${providers.oidc.login_url}?next=${encodeURIComponent(next)}` : null;

  return (
    <Flex mih="100vh" style={{ background: 'var(--app-subtle-bg)' }}>
      {/* The brand panel is hidden on a narrow window: on a phone the form is the only thing worth the screen. */}
      <Box
        visibleFrom="lg"
        pos="relative"
        p={40}
        style={{
          flex: '1.1 1 0',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
          borderRight: '1px solid var(--mantine-color-default-border)',
          background: 'var(--mantine-color-body)',
        }}
      >
        <Box
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            opacity: 0.7,
            backgroundImage:
              'radial-gradient(700px 420px at 15% 10%, rgba(66, 99, 235, 0.14), transparent 70%), radial-gradient(600px 500px at 90% 90%, rgba(21, 170, 191, 0.14), transparent 70%)',
          }}
        />
        <Box pos="relative">
          <Flex align="center" gap={12}>
            <BrandLogo size={40} />
            <Text fw={700} size="xl" style={{ letterSpacing: '-0.02em' }}>
              {branding?.title ?? 'RefExposer'}
            </Text>
          </Flex>
          <Title order={1} mt={40} maw={520} fw={600} lh={1.15} style={{ fontSize: 34, letterSpacing: '-0.025em' }}>
            <span style={{ backgroundImage: BRAND_GRADIENT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>Your referentials</span>, one API away.
          </Title>
          <Text c="dimmed" mt={12} maw={480} size="sm">
            {branding?.subtitle ?? 'A single place for every referential: explored by your team, queried by your tools.'}
          </Text>
        </Box>

        <Stack gap={20} pos="relative" mt={40}>
          {CAPABILITIES.map((item) => (
            <Flex key={item.title} gap={14}>
              <Box
                w={36}
                h={36}
                style={{
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: 'var(--mantine-radius-md)',
                  border: '1px solid var(--mantine-primary-color-light-hover)',
                  background: 'var(--mantine-primary-color-light)',
                  color: 'var(--mantine-primary-color-light-color)',
                }}
              >
                {item.icon}
              </Box>
              <Box>
                <Text size="sm" fw={500}>
                  {item.title}
                </Text>
                <Text size="xs" c="dimmed" lh={1.6} maw={380} mt={2}>
                  {item.body}
                </Text>
              </Box>
            </Flex>
          ))}
        </Stack>

        <Text size="xs" c="dimmed" pos="relative" mt={40}>
          Self-hosted. Sign-ins are logged.
        </Text>
      </Box>

      <Center flex={1} p="md">
        <Box w="100%" maw={400}>
          {/* Below the brand panel's breakpoint the logo and title head the form, as the brand panel would. */}
          <Stack align="center" gap={6} mb="lg" hiddenFrom="lg">
            <BrandLogo size={48} />
            <Text fw={700} size="lg" style={{ letterSpacing: '-0.02em' }}>
              {branding?.title ?? 'RefExposer'}
            </Text>
            <Text size="xs" c="dimmed">
              {branding?.subtitle ?? 'Expose, monitor and query referentials'}
            </Text>
          </Stack>

          <Paper withBorder shadow="sm" p="xl" radius="lg">
          <Stack>
            {/* Why the form appeared while they were working: a sign-in page with no explanation reads as a
                fault of the application, and the answer is simply to sign in again */}
            {expired && !error && (
              <Alert color="blue" icon={<IconClock size={18} />} p="sm">
                Your session ended, so you were signed out. Sign in again to carry on where you were.
              </Alert>
            )}
            {error && (
              <Alert color="red" icon={<IconAlertCircle size={18} />} p="sm">
                {error}
              </Alert>
            )}
            {pending ? (
              <RecoveryCodes codes={pending.codes} onDone={() => setMe(pending.me)} />
            ) : challenge ? (
              <Stack gap="sm">
                <Text fw={600}>{challenge.mfa === 'setup' ? 'Set up the second factor' : 'Second factor'}</Text>
                {challenge.mfa === 'setup' ? (
                  <>
                    <Text size="sm" c="dimmed">
                      A second factor is required for your account.
                    </Text>
                    {canKey && (
                      <SegmentedControl
                        value={setupMethod}
                        onChange={(v) => setSetupMethod(v as 'totp' | 'webauthn')}
                        data={[
                          { value: 'totp', label: 'Authenticator app' },
                          { value: 'webauthn', label: 'Security key / passkey' },
                        ]}
                      />
                    )}
                    {setupMethod === 'webauthn' && canKey ? (
                      <Button leftSection={<IconKey size={18} />} loading={loading} onClick={registerKey}>
                        Register a security key
                      </Button>
                    ) : (
                      enrolment && <Enrolment enrolment={enrolment} onCode={confirm} loading={loading} />
                    )}
                  </>
                ) : (
                  <>
                    {challenge.methods.webauthn && canKey && (
                      <Button leftSection={<IconKey size={18} />} loading={loading} onClick={useKey}>
                        Use your security key
                      </Button>
                    )}
                    {challenge.methods.totp ? (
                      <>
                        <Text size="sm" c="dimmed">
                          {challenge.methods.webauthn && canKey ? 'Or type' : 'Type'} the code shown by your authenticator app.
                        </Text>
                        <CodeInput onSubmit={verify} loading={loading} allowRecovery />
                      </>
                    ) : (
                      <>
                        <Text size="xs" c="dimmed">
                          No security key at hand? Use a recovery code.
                        </Text>
                        <TextInput
                          placeholder="xxxx-xxxx"
                          onKeyDown={(e) => e.key === 'Enter' && verify(e.currentTarget.value)}
                          aria-label="Recovery code"
                        />
                      </>
                    )}
                  </>
                )}
                <Button variant="subtle" size="compact-sm" onClick={() => { setChallenge(null); setEnrolment(null); setError(null); }}>
                  Back
                </Button>
              </Stack>
            ) : (
            <>
            <Box>
              <Title order={2} fz={20} fw={600}>
                Sign in
              </Title>
              <Text size="xs" c="dimmed" mt={2}>
                Use your RefExposer or directory account.
              </Text>
            </Box>
            {oidcUrl && (
              <>
                <Button component="a" href={oidcUrl} size="md" variant={showForm ? 'light' : 'filled'} leftSection={<IconKey size={18} />} fullWidth>
                  Sign in with {providers!.oidc.label}
                </Button>
                {showForm && <Divider label="or" labelPosition="center" />}
              </>
            )}
            {providers && !showForm && !oidcUrl && (
              <Alert color="orange" p="sm">
                No sign-in method is enabled: contact an administrator.
              </Alert>
            )}
            {showForm && (
            <form onSubmit={submit}>
              <Stack>
                <TextInput
                  label="Username"
                  description={providers?.ldap.enabled ? (providers.local ? `Local account or ${providers.ldap.label}` : providers.ldap.label) : undefined}
                  leftSection={<IconUser size={16} />}
                  value={username}
                  onChange={(e) => setUsername(e.currentTarget.value)}
                  autoComplete="username"
                  autoFocus={!oidcUrl}
                  required
                />
                <PasswordInput
                  label="Password"
                  leftSection={<IconLock size={16} />}
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                  autoComplete="current-password"
                  required
                />
                <Button type="submit" size="md" loading={loading} fullWidth mt="xs" variant={oidcUrl ? 'default' : 'filled'}>
                  Sign in
                </Button>
              </Stack>
            </form>
            )}
            </>
            )}
          </Stack>
          </Paper>
          {publicCount > 0 && (
            <Paper withBorder p="md" radius="lg" mt="md">
              <Group justify="space-between" wrap="nowrap" gap="sm">
                <Group gap="sm" wrap="nowrap">
                  <IconWorld size={20} aria-hidden />
                  <Box>
                    <Text size="sm" fw={500}>
                      Free referentials
                    </Text>
                    <Text size="xs" c="dimmed">
                      {publicCount} referential{publicCount > 1 ? 's' : ''} readable without an account, with examples of how to use the API.
                    </Text>
                  </Box>
                </Group>
                <Button component={Link} to="/public" variant="light" size="compact-sm">
                  Browse
                </Button>
              </Group>
            </Paper>
          )}
          <Text size="xs" c="dimmed" ta="center" mt="md">
            Restricted access: every new account must be approved by an administrator.
          </Text>
        </Box>
      </Center>
    </Flex>
  );
}
