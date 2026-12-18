"""Focused, local-only probes using the existing dashboard emulator stage."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
customer = Path(sys.argv[1]).resolve()
stage = root / 'build/phase12_2/emulators'
scratch = root / 'build/phase_13_1/verification'
config = stage / 'firebase.json'
project = 'demo-lipsak-97e24'
env = dict(os.environ, CI='true', FIREBASE_CLI_DISABLE_USAGE='true',
           JAVA_TOOL_OPTIONS='-Duser.language=en -Duser.country=US')
for key in ('GOOGLE_APPLICATION_CREDENTIALS', 'FIREBASE_TOKEN', 'ORDER_PLACEMENT_ENABLED',
            'DELIVERY_PRICING_CONFIGURED'):
    env.pop(key, None)


def run(*args, cwd=root):
    subprocess.run(['rtk', 'proxy', *args], cwd=cwd, env=env, check=True)


def suite(services, command):
    settings = json.loads(config.read_text())['emulators']
    for service, port in [('auth', 9099), ('functions', 5001), ('firestore', 8080)]:
        if settings[service] != {'host': '127.0.0.1', 'port': port}:
            raise RuntimeError('Expected the loopback-only dashboard stage')
    if (stage / 'firestore.rules').read_bytes() != (customer / 'firestore.rules').read_bytes():
        raise RuntimeError('Restage current rules with dashboard_emulators.js first')
    run('firebase', 'emulators:exec', '--project', project, '--only', services,
        '--config', str(config), command)


def orders(disabled):
    source = stage / 'functions'
    flags = source / '.env.local'
    initial = flags.read_bytes()
    if initial.decode().splitlines() != ['ORDER_PLACEMENT_ENABLED=false', 'DELIVERY_PRICING_CONFIGURED=false']:
        raise RuntimeError('Expected disabled test gates')
    if (source / 'node_modules').resolve() != (customer / 'functions/node_modules').resolve():
        raise RuntimeError('Unexpected staged dependencies')
    if json.loads((source / 'package.json').read_text())['main'] != 'orders-and-dashboard.js':
        raise RuntimeError('Expected a dashboard emulator stage with orders')
    run('node', str(source / 'node_modules/typescript/bin/tsc'), '--project',
        str(customer / 'functions/tsconfig.json'), '--outDir', str(source / 'customer-order'))
    command = f'rtk proxy node "{root / "test/contract_alignment.js"}" "{customer}" '
    # Use a separate fresh invocation after the previous emulator releases its ports.
    if disabled:
        suite('auth,firestore,functions', command + '--disabled-probe')
        return
    try:
        flags.write_bytes(initial.replace(b'=false', b'=true'))
        suite('auth,firestore,functions', command + '--positive-parent')
    finally:
        flags.write_bytes(initial)
        if flags.read_bytes() != initial:
            raise RuntimeError('Failed to restore test gates')
        print('Both isolated gates restored to false', flush=True)


def search():
    # Exercise actual Flutter sources without editing the customer checkout.
    for directory in ('lib', 'assets'):
        shutil.copytree(customer / directory, scratch / directory, dirs_exist_ok=True)
    for filename in ('pubspec.yaml', 'pubspec.lock'):
        shutil.copyfile(customer / filename, scratch / filename)
    target = scratch / 'test/search_boundaries_test.dart'
    target.parent.mkdir(exist_ok=True)
    shutil.copyfile(root / 'scripts/search_boundaries_test.dart.template', target)
    run('flutter', 'pub', 'get', '--offline', cwd=scratch)
    if (scratch / 'pubspec.lock').read_bytes() != (customer / 'pubspec.lock').read_bytes():
        raise RuntimeError('Dependency versions changed')
    suite('firestore', f'rtk proxy python "{Path(__file__).resolve()}" "{customer}" flutter')


if sys.argv[2] in ('orders', 'disabled'):
    orders(sys.argv[2] == 'disabled')
elif sys.argv[2] == 'search':
    search()
elif sys.argv[2] == 'flutter':
    if os.environ.get('FIRESTORE_EMULATOR_HOST') != '127.0.0.1:8080' or os.environ.get('GCLOUD_PROJECT') != project:
        raise RuntimeError('Expected isolated Firestore')
    run('flutter', 'test', '--no-pub', '--reporter=expanded', 'test/search_boundaries_test.dart', cwd=scratch)
    for path in (customer / 'lib').rglob('*.dart'):
        if path.read_bytes() != (scratch / path.relative_to(customer)).read_bytes():
            raise RuntimeError(f'Customer source mismatch at {path}')
    proof = root / 'phase_13_1_verification/search.json'
    proof.parent.mkdir(exist_ok=True)
    shutil.copyfile(scratch / 'search.json', proof)
else:
    raise ValueError('Choose orders, disabled or search')
