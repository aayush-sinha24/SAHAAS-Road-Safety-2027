import { registerHooks } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

// In-memory AsyncStorage stub for Node.js unit tests (does not affect React Native runtime)
const mockAsyncStorageSource = `
const store = new Map();
export default {
  async getItem(k) { return store.has(k) ? store.get(k) : null; },
  async setItem(k, v) { store.set(k, String(v)); },
  async removeItem(k) { store.delete(k); },
  async clear() { store.clear(); },
};
`;

const mockRNSource = `
export const Platform = { OS: 'android' };
export const Linking = {
  async canOpenURL() { return true; },
  async openURL() { return true; },
};
`;

const mockExpoCryptoSource = `
import crypto from 'node:crypto';
export const CryptoDigestAlgorithm = { SHA256: 'SHA-256' };
export async function digestStringAsync(_algo, data) {
  return crypto.createHash('sha256').update(String(data)).digest('hex');
}
`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@react-native-async-storage/async-storage') {
      return { url: 'sahaas-mock://async-storage', shortCircuit: true };
    }
    if (specifier === 'react-native') {
      return { url: 'sahaas-mock://react-native', shortCircuit: true };
    }
    if (specifier === 'expo-crypto') {
      return { url: 'sahaas-mock://expo-crypto', shortCircuit: true };
    }
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      if (fs.existsSync(base) && fs.statSync(base).isDirectory()) {
        const idx = path.join(base, 'index.js');
        if (fs.existsSync(idx)) {
          return { url: pathToFileURL(idx).href, shortCircuit: true };
        }
      }
      if (!fs.existsSync(base) && fs.existsSync(`${base}.js`)) {
        return { url: pathToFileURL(`${base}.js`).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'sahaas-mock://async-storage') {
      return { format: 'module', source: mockAsyncStorageSource, shortCircuit: true };
    }
    if (url === 'sahaas-mock://react-native') {
      return { format: 'module', source: mockRNSource, shortCircuit: true };
    }
    if (url === 'sahaas-mock://expo-crypto') {
      return { format: 'module', source: mockExpoCryptoSource, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
