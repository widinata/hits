import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

export async function verifyFirebaseIdToken(token: string) {
  const [{ getApps, initializeApp }, { getAuth }] = await Promise.all([
    import('firebase-admin/app'),
    import('firebase-admin/auth'),
  ]);

  if (!getApps().length) {
    initializeApp({
      projectId: firebaseConfig.projectId,
    });
  }

  return getAuth().verifyIdToken(token);
}
