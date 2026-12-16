import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

function resolveFirebaseProjectId(): string | undefined {
  if (process.env['FIREBASE_PROJECT_ID']?.trim()) {
    return process.env['FIREBASE_PROJECT_ID'].trim();
  }
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        projectId?: string;
      };
      if (parsed.projectId?.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Ignore missing or unreadable local Firebase config
  }
  return undefined;
}

const projectId = resolveFirebaseProjectId();

let adminAuth: Auth | null = null;
if (projectId) {
  const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
  adminAuth = getAuth(adminApp);
}

export { adminAuth };
