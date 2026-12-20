'use strict';

const hour = 3600000;
const day = 24 * hour;
const offset = 3 * hour;
const states = ['processing', 'shipped', 'delivered'];

// Use calendar boundaries at UTC+3 regardless of the browser and worker zones.
// The last bucket is clipped to the server clock, never to a future date.
function periods(range, now) {
  const local = new Date(now + offset);
  const year = local.getUTCFullYear();
  const midnight = Date.UTC(year, local.getUTCMonth(), local.getUTCDate()) - offset;
  let starts;
  if (range === 'today') {
    starts = Array.from({length: local.getUTCHours() + 1}, (_, i) => midnight + i * hour);
  } else if (range === 'week' || range === 'month') {
    const days = range === 'week' ? 7 : 30;
    starts = Array.from({length: days}, (_, i) => midnight - (days - 1 - i) * day);
  } else if (range === 'year') {
    starts = Array.from({length: local.getUTCMonth() + 1}, (_, i) => Date.UTC(year, i, 1) - offset);
  } else {
    return null;
  }
  return starts.map((start, i) => ({
    start:new Date(start), end:new Date(starts[i+1] ?? now+1),
  }));
}

// Only an authorized, already scoped query can enter here. Count on the server
// in the same transaction as membership verification. No order payloads leave it.
async function orderMetrics(tx, query, range, fail, type) {
  const now = Date.now();
  const windows = periods(range, now);
  if (!windows) fail('invalid-argument', 'Unsupported reporting period');
  const count = async (filtered, start, end) => {
    const selection = filtered.where('orderDate','>=',start).where('orderDate','<',end);
    const result = await tx.get(selection.count());
    return result.data().count;
  };
  const inPeriod = filtered => count(filtered, windows[0].start, windows.at(-1).end);
  // Establish the transaction snapshot before parallel aggregates. Reconcile
  // against *all* dated records in scope so malformed types/statuses cannot
  // disappear behind a zero or a plausible but partial total.
  const records = await inPeriod(query);
  const typed = query.where('orderType','==',type);
  const byStatus = status => inPeriod(typed.where('status','==',status));
  const [processing, shipped, delivered] = records
    ? await Promise.all(states.map(byStatus)) : [0, 0, 0];
  const counts = {processing, shipped, delivered};
  const total = processing + shipped + delivered;
  if (records !== total && records !== total + await byStatus('cancelled')) {
    fail('data-loss', 'Incomplete order metrics');
  }
  const trend = [];
  const eligible = typed.where('status','in',states);
  // Bound fan-out for the 30-day range and skip empty series entirely.
  for (let i=0; i<windows.length; i+=5) {
    const batch = await Promise.all(windows.slice(i,i+5).map(async ({start,end}) => ({
      start:start.toISOString(), count:total && windows.length > 1 ? await count(eligible,start,end) : total,
    })));
    trend.push(...batch);
  }
  if (trend.reduce((sum, bucket)=>sum+bucket.count,0) !== total) {
    fail('data-loss','Inconsistent order metrics');
  }
  return {range, asOf:new Date(now).toISOString(), total, counts, trend};
}

module.exports = {orderMetrics, periods};
