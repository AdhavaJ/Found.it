import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { theme } from './theme';

export type Account = { id: string; name: string; email: string | null };

// Navigation consumes account state supplied by the identity integration.
export type AccountIntegration = {
  ready: boolean;
  account: Account | null;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export function AccountScreen({ integration, onSuccess }: { integration?: AccountIntegration; onSuccess?: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!integration) return;
    const nextErrors: { name?: string; email?: string; password?: string } = {};
    if (mode === 'register' && name.trim().length < 2) nextErrors.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Enter your password.';
    if (mode === 'register' && password && password.length < 6) nextErrors.password = 'Choose a password with at least 6 characters.';
    setFieldErrors(nextErrors); setError('');
    if (Object.keys(nextErrors).length) return;
    setBusy(true); setError('');
    try {
      if (mode === 'register') await integration.register(name.trim(), email.trim(), password);
      else await integration.signIn(email.trim(), password);
      setPassword('');
      onSuccess?.();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not continue. Please try again.';
      setError(message);
      if (/email|account already/i.test(message)) setFieldErrors(current => ({ ...current, email: message }));
      else if (/password|at least 6/i.test(message)) setFieldErrors(current => ({ ...current, password: message }));
    }
    finally { setBusy(false); }
  }

  if (!integration) return <ScrollView contentContainerStyle={s.content} style={s.screen}>
    <Text style={s.title}>Account</Text><Text style={s.body}>Firebase configuration is missing. Add the public Firebase web-app values and restart Expo to enable sign-in.</Text>
  </ScrollView>;
  if (!integration.ready) return <Text style={s.body}>Restoring your session…</Text>;
  return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>{mode === 'login' ? 'Welcome back' : 'Create an account'}</Text>
      {mode === 'register' && <>
        <TextInput accessibilityLabel="Name" style={s.input} value={name} onChangeText={value => { setName(value); setFieldErrors(current => ({ ...current, name: undefined })); }} placeholder="Name" placeholderTextColor={theme.colors.muted} autoComplete="name"/>
        {!!fieldErrors.name && <Text accessibilityRole="alert" style={s.error}>{fieldErrors.name}</Text>}
      </>}
      <TextInput accessibilityLabel="Email" style={s.input} value={email} onChangeText={value => { setEmail(value); setFieldErrors(current => ({ ...current, email: undefined })); }} placeholder="Email" placeholderTextColor={theme.colors.muted} keyboardType="email-address" autoCapitalize="none" autoComplete="email"/>
      {!!fieldErrors.email && <Text accessibilityRole="alert" style={s.error}>{fieldErrors.email}</Text>}
      <TextInput accessibilityLabel="Password" style={s.input} value={password} onChangeText={value => { setPassword(value); setFieldErrors(current => ({ ...current, password: undefined })); }} placeholder="Password" placeholderTextColor={theme.colors.muted} secureTextEntry autoCapitalize="none" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}/>
      {!!fieldErrors.password && <Text accessibilityRole="alert" style={s.error}>{fieldErrors.password}</Text>}
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      <Pressable accessibilityRole="button" disabled={busy} style={s.button} onPress={() => void submit()}><Text style={s.buttonText}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Register'}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setPassword(''); }}>
        <Text style={s.link}>{mode === 'login' ? 'Create an account' : 'Already registered? Sign in'}</Text>
      </Pressable>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.space.md, gap: theme.space.md },
  title: { color: theme.colors.text, fontSize: theme.type.hero, fontWeight: '800' },
  body: { color: theme.colors.muted, fontSize: theme.type.body },
  input: { minHeight: 48, paddingHorizontal: 14, color: theme.colors.text, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, backgroundColor: theme.colors.surface },
  button: { minHeight: 48, borderRadius: theme.radius.pill, backgroundColor: theme.colors.mint, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: theme.colors.ink, fontWeight: '700' },
  link: { color: theme.colors.mint, fontWeight: '700', paddingVertical: 12 },
  error: { color: theme.colors.coral },
});
