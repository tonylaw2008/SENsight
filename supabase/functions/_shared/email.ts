interface EmailParams {
  to: string;
  subject: string;
  body: string;
}

export async function sendEmail({ to, subject, body }: EmailParams): Promise<void> {
  const smtpHost = Deno.env.get('SMTP_HOST');
  const smtpPort = Deno.env.get('SMTP_PORT') || '587';
  const smtpUser = Deno.env.get('SMTP_USER');
  const smtpPass = Deno.env.get('SMTP_PASS');
  const smtpFrom = Deno.env.get('SMTP_FROM') || smtpUser || 'noreply@example.com';

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.warn('SMTP not configured, skipping email to:', to);
    return;
  }

  try {
    const { SMTPClient } = await import('https://deno.land/x/denomailer@1.6.0/mod.ts');
    const client = new SMTPClient({
      connection: {
        hostname: smtpHost,
        port: parseInt(smtpPort, 10),
        tls: parseInt(smtpPort, 10) === 465,
        auth: {
          username: smtpUser,
          password: smtpPass,
        },
      },
    });

    await client.send({
      from: smtpFrom,
      to,
      subject,
      content: 'auto',
      html: body,
    });
    await client.close();
  } catch (error) {
    console.error('Email send failed:', error);
  }
}
