import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api/session';
import { useAuth } from '../auth/AuthProvider';
import { validateEmail, validatePassword } from '../auth/validation';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import { TextField } from '../components/TextField';
import { RootStackParamList } from '../navigation/types';
import { fonts, useTheme } from '../theme';

function FormShell({ onBack, title, subtitle, children }: { onBack: () => void; title: string; subtitle: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader onBack={onBack} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 16 }}>
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
          <AppText color="muted">{subtitle}</AppText>
          <View style={{ height: 4 }} />
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function LinkText({ children, onPress, label }: { children: string; onPress: () => void; label?: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label ?? children} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}>
      <AppText color="primaryText" style={{ fontFamily: fonts.sansBold, fontSize: 14 }}>
        {children}
      </AppText>
    </Pressable>
  );
}

const toTabs = (nav: any) => nav.reset({ index: 0, routes: [{ name: 'Tabs' }] });

export function SignInScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'SignIn'>) {
  const { signIn } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = validateEmail(email);
    const p = validatePassword(password);
    setErrors({ email: e, password: p });
    if (e || p) return;
    setBusy(true);
    const r = await signIn(email, password);
    setBusy(false);
    if (r.ok) toTabs(navigation);
    else setErrors({ password: r.error });
  };

  return (
    <FormShell onBack={() => navigation.goBack()} title="Welcome back" subtitle="Sign in to sync your words and progress.">
      <TextField label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" error={errors.email} />
      <TextField label="Password" value={password} onChangeText={setPassword} placeholder="Enter your password" secure error={errors.password} onSubmit={submit} />
      <View style={{ alignItems: 'flex-end', marginTop: -8 }}>
        <LinkText onPress={() => navigation.navigate('ForgotPassword')}>Forgot password?</LinkText>
      </View>
      <Button label={busy ? 'Signing in…' : 'Sign in'} onPress={submit} style={{ opacity: busy ? 0.6 : 1 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
        <AppText variant="caption" color="muted" style={{ fontSize: 14 }}>
          New here?
        </AppText>
        <LinkText onPress={() => navigation.navigate('CreateAccount')}>Create account</LinkText>
      </View>
      <View style={{ alignItems: 'center' }}>
        <LinkText onPress={() => toTabs(navigation)}>Continue without account</LinkText>
      </View>
    </FormShell>
  );
}

export function CreateAccountScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'CreateAccount'>) {
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = validateEmail(email);
    const p = validatePassword(password);
    setErrors({ email: e, password: p });
    if (e || p) return;
    setBusy(true);
    const r = await signUp(email, password);
    setBusy(false);
    if (r.ok) toTabs(navigation);
    else setErrors({ password: r.error });
  };

  return (
    <FormShell onBack={() => navigation.goBack()} title="Create your account" subtitle="Back up your words and keep your place on every device.">
      <TextField label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" error={errors.email} />
      <TextField label="Password" value={password} onChangeText={setPassword} placeholder="Create a password" secure hint="At least 8 characters" error={errors.password} onSubmit={submit} />
      <Button label={busy ? 'Creating account…' : 'Create account'} onPress={submit} style={{ opacity: busy ? 0.6 : 1 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
        <AppText variant="caption" color="muted" style={{ fontSize: 14 }}>
          Already have an account?
        </AppText>
        <LinkText onPress={() => navigation.navigate('SignIn')}>Sign in</LinkText>
      </View>
      <View style={{ alignItems: 'center' }}>
        <LinkText onPress={() => toTabs(navigation)}>Continue without account</LinkText>
      </View>
    </FormShell>
  );
}

export function ForgotPasswordScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>) {
  const { sendReset } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  const change = async () => {
    setError(null);
    setBusy(true);
    try {
      await api.resetPassword(email.trim(), code.trim(), password);
      navigation.navigate('SignIn');
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Could not reach the server.');
    }
    setBusy(false);
  };

  const submit = async () => {
    const e = validateEmail(email);
    setError(e);
    if (e) return;
    setBusy(true);
    const r = await sendReset(email);
    setBusy(false);
    if (r.ok) setSent(true);
    else setError(r.error);
  };

  return (
    <FormShell onBack={() => navigation.goBack()} title="Forgot password?" subtitle="Enter your email and we will send you a 6-digit code.">
      {sent ? (
        <View accessibilityLiveRegion="polite" style={{ padding: 16, borderRadius: 12, backgroundColor: colors.rating.good.bg }}>
          <AppText variant="label" style={{ color: colors.rating.good.fg }}>
            Check your email
          </AppText>
          <AppText variant="caption" style={{ color: colors.rating.good.fg, marginTop: 4 }}>
            If an account exists for {email.trim()}, a code is on its way. It works for 15 minutes.
          </AppText>
        </View>
      ) : null}
      {sent ? (
        <>
          <TextField label="6-digit code" value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" />
          <TextField label="New password (8 or more characters)" value={password} onChangeText={setPassword} secure error={error} onSubmit={change} />
          <Button label={busy ? 'Saving…' : 'Set new password'} onPress={change} />
        </>
      ) : (
        <>
          <TextField label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" error={error} onSubmit={submit} />
          <Button label={busy ? 'Sending…' : 'Send code'} onPress={submit} style={{ opacity: busy ? 0.6 : 1 }} />
        </>
      )}
      <View style={{ alignItems: 'center' }}>
        <LinkText onPress={() => navigation.navigate('SignIn')}>Back to sign in</LinkText>
      </View>
    </FormShell>
  );
}
