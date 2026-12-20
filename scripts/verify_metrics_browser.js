'use strict';

// node scripts/verify_browser.js build/phase_15 --metrics
module.exports = async function({assert,actors,log,evaluate,until,capture,pass,resize,navigate,signIn,logout,wait}) {
  const admin = await actors.login('metrics-admin');
  const click = id => evaluate(id => document.getElementById(id).click(),id);
  const select = store => evaluate(store=>{
    const el=document.getElementById('metrics-store');
    el.value=store;
    if(el.value!==store) throw Error('Missing store');
    el.dispatchEvent(new Event('change',{bubbles:true}));
  },store);
  const loaded = () => document.querySelector('#order-trend') &&
    document.querySelector('#metric-stock').textContent!=='—';
  const read = () => evaluate(()=>{
    const value = id=>document.getElementById('metric-'+id).textContent;
    return {
      scope:document.querySelector('#operator-scope').textContent,
      period:document.querySelector('[data-period]')?.dataset.period,
      numbers:['total','processing','shipped','delivered','stock'].map(value),
      points:[...document.querySelectorAll('#order-trend [data-count]')].map(c=>Number(c.dataset.count)),
      states:[...document.querySelectorAll('#order-distribution [data-state]')].map(s=>Number(s.lastElementChild.textContent.split(' ')[0])),
    };
  });
  async function verify(period,storeId,stock) {
    await until(loaded);
    const data = await actors.call(admin,{operation:'orders.metrics',range:period,
      ...(storeId?{storeId}:{allStores:true})});
    const screen = await read();
    const states = ['processing','shipped','delivered'].map(s=>data.counts[s]);
    assert.equal(screen.period,period);
    assert.equal(screen.scope,storeId || 'جميع المتاجر');
    assert.deepEqual(screen.numbers,[data.total,...states,stock].map(String));
    assert.deepEqual(screen.states,states);
    assert.deepEqual(screen.points,data.trend.map(b=>b.count));
    assert.equal(screen.points.reduce((s,n)=>s+n,0),data.total);
  }
  async function hidden(id) {
    await until(()=>!!document.querySelector('#metrics-loading,#metrics-denied,#metrics-incomplete,#metrics-error'));
    await wait(150);
    assert(await evaluate(id=>!!document.getElementById(id),id),id);
    const screen = await read();
    assert.deepEqual(screen.numbers.slice(0,4),['—','—','—','—']);
    assert.deepEqual(screen.points,[]);
    assert.deepEqual(screen.states,[]);
  }
  async function hold() {
    await evaluate(()=>{
      const real=window.dashboardRequest;
      window.dashboardRequest=async json=>{
        if(JSON.parse(json).operation!=='orders.metrics') return real(json);
        window.dashboardRequest=real;
        const result=await real(json);
        return new Promise(resolve=>{window.releaseMetrics=()=>{
          delete window.releaseMetrics;
          resolve(result);
        }});
      };
    });
    await click('metrics-refresh');
    await until(()=>typeof window.releaseMetrics==='function');
    await hidden('metrics-loading');
  }
  async function release() {
    const before=await read();
    await evaluate(()=>window.releaseMetrics());
    await wait(450);
    assert.deepEqual(await read(),before);
  }
  await navigate('');
  await signIn('metrics-admin');
  await verify('today',null,2);
  pass('Admin platform counts, chart points, status legend and low stock');
  const productCalls=()=>log.operations.filter(op=>op.operation==='products').length;
  const original=productCalls();
  for(const period of ['week','year','month']) {
    await click('period-'+period);
    await verify(period,null,2);
  }
  assert.equal(productCalls(),original);
  pass('Four reporting periods with unchanged low stock and no extra product reads');
  for(const width of [900,1024,1440]) {
    await resize(width);
    await wait(450);
    const geometry=await evaluate(()=>{
      const main=document.querySelector('#dashboard');
      const areas=['header','#dashboard','#order-kpis','#order-trend','#order-distribution'];
      const overflow=areas.filter(s=>{
        const el=document.querySelector(s);
        return el.scrollWidth>el.clientWidth+1;
      });
      const clipped=[...document.querySelectorAll('header [id^=period-],#order-kpis [id^=metric-],#order-distribution [data-state]')].filter(el=>{
        const r=el.getBoundingClientRect(), box=main.getBoundingClientRect();
        return !r.width || r.left<box.left-1 || r.right>box.right+1;
      }).map(el=>el.id||el.dataset.state);
      return {width:innerWidth,dir:getComputedStyle(main).direction,document:document.documentElement.scrollWidth,
        overflow,clipped,charts:document.querySelectorAll('#order-trend svg,#order-distribution svg').length};
    });
    log.widths.push(geometry);
    await capture('metrics-'+width);
    assert.deepEqual(geometry,{width,dir:'rtl',document:width,overflow:[],clipped:[],charts:2});
    pass('RTL dashboard and date controls at '+width+'px');
  }
  await hold();
  await click('period-week');
  await verify('week',null,2);
  await release();
  await hold();
  await select('metrics-b');
  await verify('today','metrics-b',0);
  await release();
  pass('Loading hides previous totals and late period/store results are discarded');
  await select('metrics-empty');
  await until(()=>document.querySelector('#metrics-empty'));
  assert.deepEqual((await read()).numbers,['0','0','0','0','0']);
  assert(!await evaluate(()=>!!document.querySelector('#order-trend,#order-distribution')));
  pass('Confirmed empty store displays zero without a misleading chart');
  await select('');
  await verify('today',null,2);
  await hold();
  await logout();
  await signIn('metrics-owner');
  await verify('today','metrics-a',2);
  assert(!await evaluate(()=>!!document.querySelector('#metrics-store')));
  await release();
  pass('Previous account cannot update the single-store owner dashboard');
  for(const mode of ['unavailable','partial']) {
    await evaluate(mode=>{
      const real=window.dashboardRequest;
      window.dashboardRequest=async json=>{
        if(JSON.parse(json).operation!=='orders.metrics') return real(json);
        window.dashboardRequest=real;
        if(mode==='unavailable') return JSON.stringify({error:'unavailable'});
        const body=JSON.parse(await real(json));
        body.result.trend.pop();
        return JSON.stringify(body);
      };
    },mode);
    await click('metrics-refresh');
    await hidden(mode==='partial'?'metrics-incomplete':'metrics-error');
    await click('metrics-refresh');
    await verify('today','metrics-a',2);
  }
  pass('Injected transient error and truncated response hide counts, then recover on retry');
  await actors.assign(admin,'revoke','metrics-owner','metrics-a');
  try {
    await click('metrics-refresh');
    await until(()=>document.querySelector('#metrics-denied'));
    await hidden('metrics-denied');
    pass('Real revoked membership denies the next analytics request');
  } finally {
    await actors.assign(admin,'grant','metrics-owner','metrics-a');
  }
};
