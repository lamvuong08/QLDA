import net from 'node:net';
// Minimal loopback SMTP test double. No public listener and no token logging.
export async function startSmtp() {
  const messages = [], sockets = new Set();
  const server = net.createServer(socket => {
    sockets.add(socket); socket.on('close', () => sockets.delete(socket));
    socket.setEncoding('utf8'); socket.write('220 localhost test SMTP\r\n');
    let buffer = '', data = false, content = '';
    socket.on('data', chunk => {
      buffer += chunk;
      let pos;
      while ((pos = buffer.indexOf('\r\n')) !== -1) {
        const line = buffer.slice(0, pos); buffer = buffer.slice(pos + 2);
        if (data) {
          if (line === '.') { messages.push(content); content = ''; data = false; socket.write('250 Message accepted\r\n'); }
          else content += line + '\r\n';
        } else if (/^EHLO|^HELO/.test(line)) socket.write('250 localhost\r\n');
        else if (/^MAIL FROM:|^RCPT TO:|^RSET|^NOOP/.test(line)) socket.write('250 OK\r\n');
        else if (line === 'DATA') { data = true; socket.write('354 End with .\r\n'); }
        else if (line === 'QUIT') socket.end('221 Bye\r\n');
        else socket.write('502 Unsupported command\r\n');
      }
    });
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { messages, port: server.address().port, async close() { for (const s of sockets) s.destroy(); await new Promise(resolve => server.close(resolve)); } };
}
export function tokenFromMessage(message) {
  const decoded = message.replace(/=\r\n/g, '').replace(/=3D/g, '=');
  const token = /[?&]token=([a-f0-9]{64})/.exec(decoded)?.[1];
  if (!token) throw new Error('Reset token absent from test email');
  return token;
}
