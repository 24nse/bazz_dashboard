"""Run after jaspr build. All trusted checkout gates live in the disposable emulator stage."""
import json
import os
from pathlib import Path
import shutil
import socket
import time
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
customer = Path(sys.argv[1]).resolve()
stage = root / 'build/phase12_2/emulators'
evidence = root / 'phase_14_evidence'
project = 'demo-lipsak-97e24'
env = dict(os.environ, CI='true', FIREBASE_CLI_DISABLE_USAGE='true',
           JAVA_TOOL_OPTIONS='-Duser.language=en -Duser.country=US')
for key in ('GOOGLE_APPLICATION_CREDENTIALS', 'FIREBASE_TOKEN', 'ORDER_REFERENCE_KEY',
            'ORDER_PLACEMENT_ENABLED', 'DELIVERY_PRICING_CONFIGURED'):
    env.pop(key, None)


def run(*args, cwd=root):
    subprocess.run(['rtk', 'proxy', *args], cwd=cwd, env=env, check=True)


def suite(mode):
    # On Windows the previous emulator can still be releasing its listening
    # sockets after emulators:exec exits. Never stop unrelated processes.
    deadline = time.monotonic() + 60
    for port in (9099, 5001, 8080, 9150, 4400, 4500):
        while True:
            try:
                with socket.socket() as probe:
                    probe.bind(('127.0.0.1', port))
                break
            except OSError:
                if time.monotonic() >= deadline:
                    raise RuntimeError(f'Local emulator port {port} still occupied')
                time.sleep(1)
    command = f'rtk proxy python "{Path(__file__).resolve()}" "{customer}" {mode}'
    services = 'auth,firestore,functions' + (',storage' if mode == 'security' else '')
    run('firebase', 'emulators:exec', '--config', str(stage / 'firebase.json'),
        '--project', project, '--only', services, command)


mode = sys.argv[2] if len(sys.argv) > 2 else 'backend'
evidence.mkdir(exist_ok=True)
if mode == 'probe':
    assert (stage/'functions/.env.local').read_text().splitlines() == [
        'ORDER_PLACEMENT_ENABLED=false','DELIVERY_PRICING_CONFIGURED=false']
    suite('disabled')
elif mode in ('backend', 'browser'):
    run('node', 'scripts/dashboard_emulators.js', str(customer), '--stage-orders')
    config = json.loads((stage / 'firebase.json').read_text())['emulators']
    for service, port in [('auth',9099), ('firestore',8080), ('functions',5001), ('storage',9199)]:
        assert config[service] == {'host':'127.0.0.1','port':port}
    assert (stage / 'firestore.rules').read_bytes() == (customer / 'firestore.rules').read_bytes()
    flags = stage / 'functions/.env.local'
    initial = flags.read_bytes()
    if initial.decode().splitlines() != ['ORDER_PLACEMENT_ENABLED=false','DELIVERY_PRICING_CONFIGURED=false']:
        raise RuntimeError('Unexpected checkout gates')
    try:
        flags.write_bytes(initial.replace(b'=false', b'=true'))
        suite('security' if mode != 'browser' else 'chrome')
    finally:
        flags.write_bytes(initial)
        if flags.read_bytes() != initial:
            raise RuntimeError('Failed to restore isolated gates')
        print('Both isolated checkout gates restored to false', flush=True)
        suite('disabled')
elif mode in ('security','chrome','disabled'):
    if env.get('FIRESTORE_EMULATOR_HOST') != '127.0.0.1:8080' or env.get('GCLOUD_PROJECT') != project:
        raise RuntimeError('Only run as a child of the isolated suite')
    scratch = root / 'build/phase_14'
    scratch.mkdir(exist_ok=True)
    if mode == 'disabled':
        run('node', str(root / 'test/contract_alignment.js'), str(customer), '--disabled-probe', cwd=scratch)
        shutil.copyfile(scratch/'phase_13_1_verification/checkout-disabled.json', evidence/'checkout-disabled.json')
    else:
        run('node', 'scripts/seed_products.js', '--emulator', str(customer))
        run('node', 'scripts/seed_operators.js', str(customer))
        if mode == 'security':
            run('node', str(root / 'test/operator_security.js'), str(customer), cwd=scratch)
            shutil.copyfile(scratch/'phase_12_2_evidence/security.json', evidence/'authorization.json')
        if mode == 'chrome':
            run('node','test/orders_security.js',str(customer),'--browser-fixtures')
            run('node','scripts/verify_browser.js',str(customer),'--orders')
        else:
            run('node','test/orders_security.js',str(customer))
            run('node',str(root / 'test/contract_alignment.js'), str(customer),cwd=scratch)
            shutil.copyfile(scratch/'phase_13_1_evidence/order-inventory.json', evidence/'inventory-regression.json')
else:
    raise ValueError('Use backend or browser')
