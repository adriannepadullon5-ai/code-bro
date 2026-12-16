import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useAuthStore } from '@/store/auth-store';

/** Admin website sign-in (Supabase email/password). Non-admins are rejected by AdminGate. */
export function AdminSignIn({ notice }: { notice?: string | null }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await useAuthStore.getState().signIn({ email: email.trim(), password });
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const input = {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 10,
    color: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  } as const;

  return (
    <View style={{ flex: 1, backgroundColor: '#0B1220', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <View style={{ width: '100%', maxWidth: 420, gap: 14 }}>
        <Text style={{ color: '#F1F5F9', fontSize: 28, fontWeight: '700' }}>CodeBro Admin</Text>
        <Text style={{ color: '#94A3B8', fontSize: 15 }}>Sign in with an administrator account.</Text>
        {notice ? <Text style={{ color: '#FBBF24', fontSize: 14 }}>{notice}</Text> : null}
        <TextInput
          style={input}
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor="#64748B"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          autoFocus
        />
        <TextInput
          style={input}
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor="#64748B"
          secureTextEntry
          autoComplete="current-password"
          onSubmitEditing={submit}
        />
        {error ? <Text style={{ color: '#F87171', fontSize: 14 }}>{error}</Text> : null}
        <Pressable
          onPress={submit}
          disabled={busy || !email || !password}
          style={{
            backgroundColor: '#3B82F6',
            opacity: busy || !email || !password ? 0.5 : 1,
            borderRadius: 10,
            paddingVertical: 14,
            alignItems: 'center',
          }}>
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>{busy ? 'Signing in…' : 'Sign in'}</Text>
        </Pressable>
      </View>
    </View>
  );
}
