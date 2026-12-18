"""Run current customer catalog readers against the captured Chrome records."""
from pathlib import Path
import shutil
import subprocess
import sys

customer = Path(sys.argv[1]).resolve()
root = Path.cwd()
scratch = root / 'build/phase12_3/customer-contract'
evidence = root / 'phase_12_3_evidence'
scratch.mkdir(parents=True, exist_ok=True)
shutil.copytree(customer / 'lib', scratch / 'lib', dirs_exist_ok=True)
for filename in ('pubspec.yaml', 'pubspec.lock'):
    shutil.copyfile(customer / filename, scratch / filename)
# Pub resolves declared assets even though these model tests never render them.
shutil.copytree(customer / 'assets', scratch / 'assets', dirs_exist_ok=True)
test = scratch / 'test'
test.mkdir(exist_ok=True)
shutil.copyfile(root / 'scripts/management_contract_test.dart.template', test / 'management_contract_test.dart')
shutil.copyfile(evidence / 'documents.json', scratch / 'management_documents.json')

with (evidence / 'customer-contract.txt').open('w', encoding='utf-8') as proof:
    for command in (
        ['flutter', 'pub', 'get', '--offline'],
        ['flutter', 'test', '--no-pub', '--reporter=expanded', 'test/management_contract_test.dart'],
    ):
        result = subprocess.run(['rtk', 'proxy', *command], cwd=scratch, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        output = result.stdout.decode('utf-8', 'replace')
        proof.write(output + '\n')
        print(output[-1300:])
        result.check_returncode()
assert (scratch / 'pubspec.lock').read_bytes() == (customer / 'pubspec.lock').read_bytes()
for source in (customer / 'lib').rglob('*.dart'):
    assert source.read_bytes() == (scratch / source.relative_to(customer)).read_bytes()
