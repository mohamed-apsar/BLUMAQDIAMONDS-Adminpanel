import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const port = 15174;
const host = '127.0.0.1';
export const fixtureOrigin = 'http://' + host + ':' + port;

export default async function startFixture() {
  const server = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    envDir: false,
    server: { host, port, strictPort: true, watch: null },
  });
  try {
    await server.listen();
  } catch (error) {
    await server.close();
    throw error;
  }
  return () => server.close();
}
