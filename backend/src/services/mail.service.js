import nodemailer from 'nodemailer';
export function createMailer(config) {
  if (config.mailMode === 'disabled') return { enabled: false, async sendReset() { throw new Error('Mail disabled'); }, async send() { throw new Error('Mail disabled'); }, close() {} };
  const transport = nodemailer.createTransport({
    host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465,
    ...(config.smtp.user ? { auth: { user: config.smtp.user, pass: config.smtp.password } } : {}),
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  return {
    enabled: true,
    async sendReset(email, url) {
      const result = await transport.sendMail({ from: config.smtp.from, to: email, subject: 'An Mộc Spa - Đặt lại mật khẩu', text: `Mở liên kết để đặt lại mật khẩu: ${url}\nNếu bạn không yêu cầu, hãy bỏ qua email này.` });
      if (!result.accepted?.length) throw new Error('Mail not accepted');
    },
    // QLDA-51: generic plain-text message (e.g. package purchase confirmation). Throws when not accepted.
    async send({ to, subject, text }) {
      const result = await transport.sendMail({ from: config.smtp.from, to, subject, text });
      if (!result.accepted?.length) throw new Error('Mail not accepted');
    },
    close() { transport.close(); },
  };
}
