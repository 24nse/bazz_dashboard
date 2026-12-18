// Loopback-only test actor helpers. No production options or service account.
'use strict';
const path = require('node:path');
const projectId = 'demo-lipsak-97e24';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
const admin = require(path.resolve(process.argv[2], 'functions/node_modules/firebase-admin'));
const app = admin.initializeApp({projectId}, 'test-operator');
const db = app.firestore(), auth = app.auth();
const email = uid => uid + '@example.test';
const password = 'local-test-only-12';
const endpoint = 'http://127.0.0.1:5001/' + projectId + '/me-central1/dashboardOperator';
async function login(uid, pass = password) {
  const result = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',
    {method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:email(uid), password:pass, returnSecureToken:true})});
  const body = await result.json();
  if (!body.idToken) throw Error(body.error.message);
  return body.idToken;
}
async function call(token, data) {
  const result = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/json',
    ...(token ? {Authorization:'Bearer ' + token} : {})},body:JSON.stringify({data})});
  const body = await result.json();
  if (body.error) throw Object.assign(Error(body.error.status + ' ' + body.error.message), {status:body.error.status});
  return body.result;
}
const assign = (token, action, uid, storeId) => call(token, {operation:'membership',action,uid,storeId});
module.exports = {auth, db, app, admin, email, password, login, call, assign, projectId};
