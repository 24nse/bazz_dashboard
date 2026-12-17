// The browser only reads the public catalog. Credentials must belong to a Web app.
(() => {
  'use strict';
  const projectId = 'lipsak-97e24';
  const config = Object.freeze({
    projectId,
    authDomain: projectId + '.firebaseapp.com',
    storageBucket: 'lipsak-97e24.firebasestorage.app',
    messagingSenderId: '764282864196',
    apiKey: '',
    appId: ''
  });
  const region = 'me-central1';
  const catalog = new Set(['Products', 'Stores', 'Categories', 'Brands']);
  let database;

  function connect(isolated) {
    if (database) return database;
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    if (isolated && !local) throw new Error('Emulator build requires loopback hosting');
    if (!local && (!config.apiKey || !config.appId)) {
      throw new Error('Firebase Web app credentials are not configured');
    }
    // The emulator does not need real credentials. Never reuse a default app
    // that may already be connected to a different project or environment.
    const app = firebase.initializeApp(local
      ? {...config, apiKey: 'emulator-only', appId: 'emulator-only'}
      : config, 'dashboard');
    const db = app.firestore();
    if (local) {
      const host = '127.0.0.1';
      // Loopback uses HTTP/1.1. Release streaming connections on page changes.
      window.addEventListener('pagehide', () => db.disableNetwork());
      window.addEventListener('pageshow', event => {
        if (event.persisted) db.enableNetwork();
      });
      db.useEmulator(host, 8080);
      app.auth().useEmulator('http://' + host + ':9099', {disableWarnings: true});
      app.storage().useEmulator(host, 9199);
      app.functions(region).useEmulator(host, 5001);
    }
    database = db;
    return db;
  }

  function documentData(doc) {
    const data = doc.data();
    if (data.createdAt instanceof firebase.firestore.Timestamp) {
      data.createdAt = data.createdAt.toDate().toISOString();
    }
    if (data.geoPoint instanceof firebase.firestore.GeoPoint) {
      const {latitude, longitude} = data.geoPoint;
      data.geoPoint = {latitude, longitude};
    }
    return {...data, id: doc.id};
  }

  window.readCatalog = async (collection, storeId, id, isolated) => {
    if (!catalog.has(collection)) throw new Error('Invalid catalog path');
    const ref = connect(isolated).collection(collection);
    if (id !== null) {
      if (!id || id.includes('/') || id === '.' || id === '..') {
        throw new Error('Invalid document ID');
      }
      const doc = await ref.doc(id).get({source: 'server'});
      return JSON.stringify(doc.exists ? [documentData(doc)] : []);
    }
    const query = storeId === null ? ref : ref.where('storeId', '==', storeId);
    const snapshot = await query.get({source: 'server'});
    return JSON.stringify(snapshot.docs.map(documentData));
  };
})();
