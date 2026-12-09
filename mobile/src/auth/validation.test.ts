import { validateEmail, validatePassword } from './validation';

describe('validateEmail', () => {
  it('accepts a normal email', () => expect(validateEmail('you@example.com')).toBeNull());
  it('trims spaces', () => expect(validateEmail('  you@example.com ')).toBeNull());
  it('rejects empty', () => expect(validateEmail('')).toMatch(/Enter your email/));
  it('rejects a missing @', () => expect(validateEmail('you.example.com')).toMatch(/valid email/));
  it('rejects a missing domain ending', () => expect(validateEmail('you@example')).toMatch(/valid email/));
});

describe('validatePassword', () => {
  it('accepts 8 characters', () => expect(validatePassword('abcd1234')).toBeNull());
  it('rejects empty', () => expect(validatePassword('')).toMatch(/Enter your password/));
  it('rejects short passwords', () => expect(validatePassword('abc123')).toMatch(/at least 8/));
});
