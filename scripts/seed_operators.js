// Run after seed_products.js on a fresh dashboard emulator suite.
'use strict';
const {auth, db, app, email, password, login, assign} = require('../test/emulator_support');
async function seed() {
  const actors = ['admin','owner-a','owner-b','multi','customer','revoked','unassigned','disabled','orphan','malformed'];
  for (const uid of actors) {
    await auth.createUser({uid, email:email(uid), password, disabled:uid === 'disabled'});
    if (uid !== 'orphan') await db.doc('Users/' + uid).create({id:uid,email:email(uid)});
  }
  await auth.setCustomUserClaims('admin', {role:'admin'});
  const token = await login('admin');
  for (const [uid, store] of [['owner-a','01'],['owner-b','02'],['multi','01'],['multi','02'],['revoked','01']]) {
    await assign(token, 'grant', uid, 'store_' + store);
  }
  await assign(token, 'revoke', 'revoked', 'store_01');
  console.log('Created',actors.length,'isolated identities. Admin callable assigned five grants and revoked one.');
}
seed().catch(e => {console.error(e.message);process.exitCode=1;}).finally(() => app.delete());
