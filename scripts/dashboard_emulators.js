// node scripts/dashboard_emulators.js <customer-root>
// Disposable Functions source, unmodified customer rules and installed dependencies.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
if (!process.argv[2]) throw Error('Supply the customer checkout');
const customer = path.resolve(process.argv[2]);
const root = path.resolve('build/phase12_2/emulators');
const source = path.join(root, 'functions');
const stageOrders = process.argv.includes('--stage-orders');
const testOrders = !stageOrders && process.argv.includes('--with-orders');
const includeOrders = stageOrders || testOrders;
fs.mkdirSync(source, {recursive: true});
for (const name of ['firestore.rules', 'storage.rules']) {
  fs.copyFileSync(path.join(customer, name), path.join(root, name));
}
// Exclude one new prefix from the legacy catch-all read grant. No customer rule file is changed.
const storageRules = fs.readFileSync(path.join(root,'storage.rules'),'utf8');
const oldGrant = 'match /{folder}/{allPaths=**} {\n      allow read: if true;';
const revisedGrant = oldGrant.replace('if true', "if folder != 'ProductMedia'");
const normalizedRules = storageRules.replace(/\r\n/g, '\n');
if (normalizedRules.split(oldGrant).length !== 2) throw Error('Review customer Storage rules before staging the overlay');
fs.writeFileSync(path.join(root,'storage.rules'), normalizedRules.replace(oldGrant,revisedGrant));
const modules = path.join(source, 'node_modules');
const installed = path.join(customer, 'functions/node_modules');
if (!fs.existsSync(modules)) fs.symlinkSync(installed, modules, 'junction');
if (fs.realpathSync(modules) !== fs.realpathSync(installed)) throw Error('Unexpected dependency directory');
const {dependencies} = JSON.parse(fs.readFileSync(path.join(customer, 'functions/package.json')));
fs.writeFileSync(path.join(source,'package.json'), JSON.stringify({name:'isolated-dashboard',
  private:true, main:includeOrders?'orders-and-dashboard.js':'dashboard.js', engines:{node:'20'}, dependencies}));
for (const file of ['dashboard.js', 'catalog.js', 'product_writer.js', 'product_media.js', 'variations.js', 'inventory.js', 'orders.js', 'order_metrics.js']) {
  fs.copyFileSync(path.join('emulator', file), path.join(source, file));
}
{
  // Build the authoritative projection even when checkout is disabled.
  const tsconfig = path.join(customer,'functions','tsconfig.json');
  const compiler = path.join(installed,'typescript','bin','tsc');
  const built = spawnSync(process.execPath,[compiler,'--project',tsconfig,'--outDir',path.join(source,'customer-order')],
    {stdio:'inherit'});
  if (built.status !== 0) throw Error('Customer Functions build failed');
  if (includeOrders) fs.writeFileSync(path.join(source,'orders-and-dashboard.js'),
    "module.exports={...require('./dashboard'),...require('./customer-order/index')};\n");
}
// One private key per disposable suite, shared by the local Functions workers.
fs.writeFileSync(path.join(source,'.env'),
  'ORDER_REFERENCE_KEY=' + require('node:crypto').randomBytes(32).toString('hex') + '\n');
fs.writeFileSync(path.join(source,'.env.local'),
  'ORDER_PLACEMENT_ENABLED=' + testOrders + '\nDELIVERY_PRICING_CONFIGURED=' + testOrders + '\n');
const local = port => ({host:'127.0.0.1', port});
fs.writeFileSync(path.join(root,'firebase.json'), JSON.stringify({
  functions:{source:'functions'}, firestore:{rules:'firestore.rules'}, storage:{rules:'storage.rules'},
  emulators:{auth:local(9099), firestore:local(8080), storage:local(9199), functions:local(5001),
    ui:{enabled:false}, singleProjectMode:true}
}, null, 2));
if (stageOrders) process.exit(0);
const env = {...process.env, JAVA_TOOL_OPTIONS:'-Duser.language=en -Duser.country=US',
  FIREBASE_CLI_DISABLE_USAGE:'true', CI:'true'};
delete env.GOOGLE_APPLICATION_CREDENTIALS;
delete env.FIREBASE_TOKEN;
delete env.ORDER_PLACEMENT_ENABLED;
delete env.DELIVERY_PRICING_CONFIGURED;
const child = spawn('firebase', ['emulators:start','--only','auth,firestore,storage,functions',
  '--project','demo-lipsak-97e24'], {cwd:root, stdio:'inherit', env, shell:process.platform==='win32'});
child.on('exit', code => {process.exitCode = code ?? 1;});
