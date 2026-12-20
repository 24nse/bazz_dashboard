'use strict';

// After a store change, the next session read must update the selector without
// discarding an unsaved second store in the same administrator scope.
module.exports = async function checkAdminDraft({assert, click, field, evaluate, wait}, storeId, name) {
  await click('#catalog-create');
  await field('id', 'unsaved-check');
  await field('name', 'Transient UAT draft');
  for (let i = 0; i < 75; i++) {
    const updated = await evaluate((id, label) =>
      [...document.querySelectorAll('#catalog-scope option')].some(
        option => option.value === id && option.textContent === label), storeId, name);
    if (updated) break;
    await wait(200);
  }
  assert.deepEqual(await evaluate(id => [
    [...document.querySelectorAll('#catalog-scope option')].find(o => o.value === id)?.textContent,
    document.querySelector('#catalog-id')?.value,
    document.querySelector('#catalog-name')?.value,
  ], storeId), [name, 'unsaved-check', 'Transient UAT draft']);
  await click('#catalog-close');
};
