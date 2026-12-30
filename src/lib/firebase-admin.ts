import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

export async function verifyFirebaseIdToken(token: string) {
  const [{ getApp, getApps, initializeApp }, { getAuth }] = await Promise.all([
    import('firebase-admin/app'),
    import('firebase-admin/auth'),
  ]);

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() || firebaseConfig.projectId;
  const app = getApps().length
    ? getApp()
    : initializeApp({
        projectId,
      });

  return getAuth(app).verifyIdToken(token);
}
