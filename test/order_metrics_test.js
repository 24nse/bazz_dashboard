'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {periods, orderMetrics} = require('../emulator/order_metrics');

function windowAt(range, iso, start, count) {
  const clock = Date.parse(iso);
  const windows = periods(range,clock);
  assert.equal(windows.length,count);
  assert.equal(+windows[0].start,Date.parse(start));
  assert.equal(+windows.at(-1).end,clock + 1);
  for(let i=1;i<windows.length;i++) assert.equal(+windows[i-1].end,+windows[i].start);
}

test('New local day starts at 21:00 UTC and includes the first millisecond',()=>{
  windowAt('today','2026-12-31T21:00:00Z','2026-12-31T21:00:00Z',1);
  windowAt('today','2026-12-31T20:59:59.999Z','2026-12-30T21:00:00Z',24);
});
test('Seven local dates include today and span year boundaries',()=>{
  windowAt('week','2027-01-02T01:55:00Z','2026-12-26T21:00:00Z',7);
});
test('Thirty dates handle the leap day, independent of host timezone',()=>{
  windowAt('month','2024-03-01T10:30:00Z','2024-01-31T21:00:00Z',30);
});
test('Calendar year has no future months and resets at UTC+3 midnight',()=>{
  windowAt('year','2026-12-31T20:59:59Z','2025-12-31T21:00:00Z',12);
  windowAt('year','2026-12-31T21:00:00Z','2026-12-31T21:00:00Z',1);
});
test('Reject arbitrary ranges before accessing order documents',async()=>{
  for(const range of [null,undefined,'all','custom',{},['week']]){
    await assert.rejects(orderMetrics(null,null,range,code=>{throw Error(code);}),/invalid-argument/);
  }
});
