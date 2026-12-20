// Public catalog compatibility probe and the authenticated dashboard share one SDK app.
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
  let database, auth, operator;

  function connect(isolated) {
    if (database) return database;
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    if (isolated && !local) throw new Error('Emulator build requires loopback hosting');
    if (!local) {
      throw new Error('Firebase Web app credentials are not configured');
    }
    // The emulator does not need real credentials. Never reuse a default app
    // that may already be connected to a different project or environment.
    const app = firebase.initializeApp({
      ...config, projectId: 'demo-' + projectId, apiKey: 'emulator-only', appId: 'emulator-only',
    }, 'dashboard');
    const db = app.firestore();
    const host = '127.0.0.1';
    // A restored browser snapshot must resolve the current session from scratch.
    window.addEventListener('pagehide', event => {
      if (event.persisted) document.documentElement.style.visibility = 'hidden';
      db.disableNetwork();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) location.reload();
    });
    db.useEmulator(host, 8080);
    auth = app.auth();
    auth.useEmulator('http://' + host + ':9099', {disableWarnings: true});
    app.storage().useEmulator(host, 9199);
    operator = app.functions(region);
    operator.useEmulator(host, 5001);
    database = db;
    return db;
  }

  window.observeOperator = notify => {
    let unsubscribe, disposed = false;
    async function start() {
      connect(true);
      await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
      if (disposed) return;
      unsubscribe = auth.onIdTokenChanged(user => notify(user?.uid || ''),
        () => notify('!error'));
    }
    start().catch(() => { if (!disposed) notify('!error'); });
    return () => { disposed = true; unsubscribe?.(); };
  };

  window.dashboardRequest = async json => {
    try {
      connect(true);
      const data = JSON.parse(json);
      if (data.operation === 'login') {
        await auth.signInWithEmailAndPassword(data.email, data.password);
        return '{}';
      }
      if (data.operation === 'logout') {
        await auth.signOut();
        return '{}';
      }
      if (!['session', 'products', 'catalog', 'membership', 'inventory', 'orders.list', 'orders.detail', 'orders.transition', 'orders.metrics'].includes(data.operation)) throw Error('Unsupported request');
      const current = auth.currentUser;
      if (!current) return JSON.stringify({error:'unauthenticated'});
      const response = await operator.httpsCallable('dashboardOperator', {timeout:15000})(data);
      if (auth.currentUser !== current) return JSON.stringify({error:'unauthenticated'});
      return JSON.stringify({result:response.data});
    } catch (error) {
      // Never pass SDK messages, tokens or credentials into rendered UI.
      const code = error.message === 'Account disabled' ? 'user-disabled' :
        String(error.code || 'unavailable').split('/').pop();
      return JSON.stringify({error:code});
    }
  };

  // The same callable protocol over XHR exposes actual request-upload progress.
  // The SDK still owns Firebase login and supplies the signed-in operator token.
  window.sendDashboardProduct = (json, files, progress, done) => {
    let aborted = false;
    let xhr;
    const readers = new Set();
    const complete = (error, result) => {
      if (!aborted) done(JSON.stringify(error ? {error} : {result}));
    };
    const encode = file => new Promise((resolve, reject) => {
      const reader = new FileReader();
      readers.add(reader);
      reader.onload = () => { readers.delete(reader); resolve(reader.result.split(',')[1]); };
      reader.onerror = reader.onabort = () => { readers.delete(reader); reject(Error('file-read')); };
      reader.readAsDataURL(file);
    });
    async function start() {
      connect(true);
      const current = auth.currentUser;
      if (!current) return complete('unauthenticated');
      const {slots, ...data} = JSON.parse(json);
      if (data.operation !== 'saveProduct' || !Array.isArray(slots) ||
          slots.length !== files.length || slots.length > 4 ||
          files.some(file => file.size < 1 || file.size > 5 * 1024 * 1024)) {
        return complete('invalid-argument');
      }
      const media = await Promise.all(files.map(async (file, i) => ({
        slot:slots[i], name:file.name, type:file.type, base64:await encode(file),
      })));
      const token = await current.getIdToken();
      if (aborted) return;
      if (auth.currentUser !== current) return complete('unauthenticated');
      xhr = new XMLHttpRequest();
      xhr.open('POST','http://127.0.0.1:5001/demo-' + projectId + '/' + region + '/dashboardOperator');
      xhr.setRequestHeader('Authorization','Bearer ' + token);
      xhr.setRequestHeader('Content-Type','application/json');
      xhr.timeout = 90000;
      xhr.upload.onprogress = event => {
        if (!aborted && event.lengthComputable) progress(event.loaded / event.total);
      };
      xhr.upload.onload = () => { if (!aborted) progress(1); };
      xhr.onload = () => {
        if (auth.currentUser !== current) return complete('unauthenticated');
        try {
          const response = JSON.parse(xhr.responseText);
          if (response.error) complete(String(response.error.status || 'UNKNOWN').toLowerCase().replaceAll('_','-'));
          else if (xhr.status === 200 && response.result?.id === data.id) complete(null,response.result);
          else complete('unavailable');
        } catch { complete('unavailable'); }
      };
      xhr.onerror = xhr.ontimeout = () => complete('unavailable');
      xhr.send(JSON.stringify({data:{...data, media}}));
    }
    start().catch(error => complete(error.message === 'file-read' ? 'invalid-argument' : 'unavailable'));
    return () => {
      aborted = true;
      for (const reader of readers) reader.abort();
      xhr?.abort();
    };
  };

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
