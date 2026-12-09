export type Mailer = (to: string, subject: string, text: string) => Promise<void>;

/** Sends email through Resend's HTTP API. */
export function createResendMailer(apiKey: string, from: string): Mailer {
  return async (to, subject, text) => {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to, subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Email service answered ${res.status}`);
  };
}
