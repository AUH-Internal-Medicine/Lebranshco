'use strict';
const root = document.querySelector('#root'), dialog = document.querySelector('#editor');
const live = document.body.dataset.live === 'true', base = document.body.dataset.base || './';
const portal = document.body.dataset.portal === 'admin' ? 'admin' : 'rep';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => crypto.randomUUID(), num = v => Number(v).toLocaleString('ar');
function localDay(date = new Date()) { return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-'); }
const today = localDay(), dateText = d => new Date(d + 'T12:00:00').toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long' });
const brand = () => `<div class="brand"><img alt="" src="${esc(base)}assets/logo.jpg"><div><strong>ليبرانشكو</strong><small dir="ltr">LEBRANSHCO</small></div></div>`;
let actor, token, events = [], accounts = [], page = '', focus = '', day = today, search = '', specialty = '', from = '', to = '', area = '', pending = false;
const stateNames = { planned: 'مجدولة', done: 'مكتملة', cancelled: 'ملغاة' };
const pages = { today: 'اليوم والرزنامة', regions: 'مناطقي', doctors:'الأطباء', doctor: 'ملف الطبيب', region: 'أطباء المنطقة', log: 'السجل', stats: 'الإحصائيات', profile: 'حسابي', accounts: 'المندوبون', products: 'دليل الأصناف' };
const paths = { doctors:'M4 4v5a5 5 0 0 0 10 0V4 M9 14v3a4 4 0 0 0 8 0v-3 M15 11a2 2 0 1 0 4 0 2 2 0 0 0-4 0', products:'m3 7 9-4 9 4-9 4z M3 7v10l9 4 9-4V7m-9 4v10',accounts:'M3 20c0-7 13-7 13 0 M6 7a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0 M16 5c4 0 4 6 0 6m2 4c2 0 3 2 3 4',today: 'M3 7h18v14H3z M7 3v6m10-6v6M3 12h18', regions: 'm3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15m6-12v15', log: 'M5 3h14v18H5z M8 8h8m-8 5h8m-8 4h5', stats: 'M3 3v18h18 M7 17v-5m5 5V6m5 11v-8', profile: 'M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0 M4 21c0-8 16-8 16 0' };
const icon = k => paths[k] ? `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>` : '';
const btn = (title, action, id = '', cls = '') => `<button type="button" class="${cls}" data-act="${action}" data-id="${esc(id)}">${esc(title)}</button>`;
const field = (label, name, value = '', type = 'text', extra = '') => `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`;
const select = (label, name, options, value = '', extra = '') => `<label>${label}<select name="${name}" ${extra}>${options.map(([k, v]) => `<option value="${esc(k)}" ${String(value) === String(k) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
const all = () => Model.latest(events), list = k => all().filter(e => e.kind === k), get = id => all().find(e => e.id === id), name = id => get(id)?.data.name || '—';
const opts = k => list(k).map(e => [e.id, k === 'region' && e.data.province ? e.data.province+' / '+e.data.name : e.data.name]), empty = t => `<p class="empty">${t}</p>`;
const prettyItems = v => v.data.items.map(i => name(i.product) + ' × ' + num(i.qty)).join('، ') || 'دون عينات';
const visits = () => list('visit').sort((a, b) => (b.data.day + b.data.time).localeCompare(a.data.day + a.data.time) || b.at.localeCompare(a.at));
const prior = (id, cutoff = today) => visits().find(e => e.data.doctor === id && e.data.status === 'done' && e.data.day <= cutoff);
function rpc(method, ...args) { return new Promise((res, rej) => google.script.run.withSuccessHandler(res).withFailureHandler(e => rej(Error(e.message)))[method](...args)); }
const bytes = a => Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
async function derive(pwd, salt) { const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(pwd), 'PBKDF2', false, ['deriveBits']); return bytes(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 600000, hash: 'SHA-256' }, key, 256))); }
function toast(t) { document.querySelector('.message')?.remove(); const n = document.createElement('div'); n.className = 'message'; n.setAttribute('role', 'status'); n.textContent = t; document.body.append(n); setTimeout(() => n.remove(), 4500); }
function fail(e) { const el = (dialog.open ? dialog : root).querySelector('[role=alert]'); if (el)
    el.textContent = e.message;
else
    toast(e.message); }
function modal(title, html, submit, button = 'حفظ') { dialog.innerHTML = `<div class="split"><h2>${esc(title)}</h2>${btn('إغلاق', 'close')}</div><form>${html}<p role="alert" class="error"></p><button class="primary">${button}</button></form>`; dialog.showModal(); hydratePhotos(dialog); dialog.querySelector('form').onsubmit = async (ev) => { ev.preventDefault(); if (pending)
    return; pending = true; const f = ev.target, b = f.querySelector('button.primary'); b.disabled = true; try {
    await submit(Object.fromEntries(new FormData(f)), f);
    dialog.close();
    render();
}
catch (e) {
    fail(e);
}
finally {
    pending = false;
    b.disabled = false;
} }; }
function start() {
    showAccess().catch(e=>{root.innerHTML=`<section class="panel">${brand()}<p role="alert">${esc(e.message)}</p></section>`;});
}
async function reload() {
    const snapshot=await rpc('snapshot',token);
    events=snapshot.events;
    accounts=snapshot.accounts;
}
function openHome() { clearDirectoryFilters(); page = actor.role === 'admin' ? 'accounts' : 'today'; day = today; focus = search = specialty = area = from = to = ''; render(); }
async function write(kind, row, data, custom) { const input = { kind, id: row?.id || custom || uid(), rev: row?.rev || 0, data }; const e=await rpc('save',token,input); events.push(e); toast('تم الحفظ'); return e; }
const heading = (title, action = '') => `<header class="split heading"><h1>${esc(title)}</h1><div class="actions">${action}</div></header>`;
function visitRow(v) { const d = v.data; return `<div class="row"><div><strong>${esc(name(d.doctor))}</strong><small>${esc(dateText(d.day))} · ${esc(d.time || 'وقت مفتوح')} · ${stateNames[d.status]}</small>${d.status === 'done' ? `<p>${esc(prettyItems(v))}</p>${visitPhotos(v)}` : ''}${d.notes ? `<p>${esc(d.notes)}</p>` : ''}</div><div class="actions">${btn('ملف الطبيب', 'doctor', d.doctor, 'link')}${btn(d.status === 'planned' ? 'فتح الموعد' : 'تعديل', 'visit', v.id)}</div></div>`; }
function regions() {
    const groups = new Map(), doctors = list('doctor'), scheduled = visits().filter(v=>v.data.status==='planned');
    for (const city of list('region')) {
        const province=city.data.province || '';
        if (!groups.has(province)) groups.set(province,[]);
        groups.get(province).push(city);
    }
    const sections = [...groups].sort(([a],[b])=>a.localeCompare(b,'ar')).map(([province,cities])=>{
        const cards=cities.map(city=>{
            const ids=new Set(doctors.filter(d=>d.data.region===city.id).map(d=>d.id));
            const count=scheduled.filter(v=>ids.has(v.data.doctor)).length;
            return `<button class="tile city-card" data-act="region" data-id="${esc(city.id)}"><strong>${esc(city.data.name)}</strong><small>الأطباء ${num(ids.size)} · المواعيد المجدولة ${num(count)}</small></button>`;
        }).join('');
        return `<section class="section"><h2>${province?'محافظة '+esc(province):'مناطق سابقة بحاجة إلى تصنيف'}</h2><div class="grid">${cards}</div></section>`;
    });
    return heading('مناطق التغطية',btn('إضافة مدينة','editRegion','','primary'))+(sections.join('')||empty('اختر المحافظة وأضف أول مدينة تغطيها.'));
}
function region() { const docs = list('doctor').filter(d => d.data.region === focus), filtered = docs.filter(d => d.data.name.includes(search) && (!specialty || d.data.specialty === specialty)); return btn(get(focus).data.province?'محافظة '+get(focus).data.province:'مناطقي', 'nav', 'regions', 'link') + heading(name(focus), btn('إضافة طبيب', 'editDoctor', '', 'primary') + btn('تعديل المدينة', 'editRegion', focus)) + regionMapBlock(get(focus)) + `<div class="filters">${field('بحث باسم الطبيب', 'search', search, 'search')}${select('الاختصاص', 'specialty', [['', 'الكل'], ...Array.from(new Set(docs.map(d => d.data.specialty).filter(Boolean)), s => [s, s])], specialty)}</div>` + (filtered.map(d => `<div class="row"><div><strong>${esc(d.data.name)}</strong><small>${esc(d.data.specialty)} · ${esc(d.data.address)}</small></div>${btn('ملف الطبيب', 'doctor', d.id)}</div>`).join('') || empty('لا يوجد أطباء مطابقون.')); }
const directoryFilters={province:'',city:'',discipline:'',history:''};
function clearDirectoryFilters(){for(const key of Object.keys(directoryFilters))directoryFilters[key]='';search='';}
function arabicSearch(value){
    return String(value||'').normalize('NFKD').toLowerCase().replace(/\p{M}|ـ/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function doctorsDirectory(){
    const docs=list('doctor'), cities=list('region'), byCity=new Map(cities.map(c=>[c.id,c.data]));
    const history=new Map();
    for(const visit of visits()){
        const v=visit.data,h=history.get(v.doctor)||{};
        if(v.status==='done'&&!h.last)h.last=v.day;
        if(v.status==='planned'&&v.day>=today)h.upcoming=true;
        history.set(v.doctor,h);
    }
    const words=arabicSearch(search).split(' ').filter(w=>w&&!['د','دكتور','الدكتور','الدكتوره'].includes(w));
    const f=directoryFilters;
    const matches=docs.filter(doc=>{
        const d=doc.data,c=byCity.get(d.region)||{},h=history.get(doc.id)||{};
        const text=arabicSearch([d.name,d.specialty,d.address,c.name,c.province].join(' '));
        return words.every(w=>text.includes(w)) && (!f.province||f.province===c.province) &&
            (!f.city||f.city===d.region) && (!f.discipline||f.discipline===d.specialty) &&
            (!f.history||(f.history==='upcoming'?h.upcoming:f.history==='visited'?h.last:!h.last));
    }).sort((a,b)=>a.data.name.localeCompare(b.data.name,'ar'));
    const unique=arr=>[...new Set(arr.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar')).map(x=>[x,x]);
    const filters=field('البحث بالاسم أو الاختصاص أو العنوان','search',search,'search')+
        select('المحافظة','province',[['','كل المحافظات'],...unique(cities.map(c=>c.data.province))],f.province)+
        select('المدينة','city',[['','كل المدن'],...cities.filter(c=>!f.province||f.province===c.data.province).map(c=>[c.id,c.data.name])],f.city)+
        select('الاختصاص','discipline',[['','كل الاختصاصات'],...unique(docs.map(d=>d.data.specialty))],f.discipline)+
        select('الزيارات','history',[['','كل الأطباء'],['visited','تمت زيارته'],['new','لم تتم زيارته'],['upcoming','لديه موعد قادم']],f.history);
    const rows=matches.map(({id,data:d})=>{
        const c=byCity.get(d.region)||{},h=history.get(id)||{};
        return `<article class="row"><div><strong>${esc(d.name)}</strong><small>${esc([d.specialty,c.province,c.name].filter(Boolean).join(' · '))}</small><p>${h.last?'آخر زيارة · '+esc(dateText(h.last)):'لم تُسجّل زيارة بعد'}</p></div><div class="actions">${btn('فتح الملف','doctor',id)}${btn('تعديل','editDoctor',id,'link')}</div></article>`;
    }).join('');
    return heading('الأطباء',btn('إضافة طبيب','editDoctor','','primary'))+`<div class="filters directory-filters">${filters}</div><div class="split"><p>الأطباء المعروضون: ${num(matches.length)} من ${num(docs.length)}</p>${search||Object.values(f).some(Boolean)?btn('مسح الفلاتر والبحث','clearDirectory'):''}</div>`+(rows||empty(docs.length?'لا توجد نتائج مطابقة.':'أضف أول طبيب إلى قائمتك.'));
}
function doctor() { const d = get(focus).data, last = prior(focus), rows = visits().filter(v => v.data.doctor === focus), future = rows.filter(v => v.data.status === 'planned' && v.data.day >= today).reverse()[0]; return btn('قائمة الأطباء','nav','doctors','link') + btn(name(d.region), 'region', d.region, 'link') + heading(d.name, btn('تعديل الملف', 'editDoctor', focus)) + `<p>${esc(d.specialty)} · ${esc(d.address)} ${d.map ? `<a href="${esc(d.map)}" target="_blank" rel="noopener noreferrer">فتح الخريطة</a>` : ''}</p><section class="hero"><small>آخر زيارة مكتملة</small><h2>${last ? esc(dateText(last.data.day)) : 'أول زيارة لم تُسجّل بعد'}</h2><p>${last ? esc(prettyItems(last)) : ''}</p>${last ? visitPhotos(last) : ''}${future ? `<p>الموعد القادم · ${esc(dateText(future.data.day))} ${esc(future.data.time)}</p>` : ''}<div class="actions">${btn('تسجيل زيارة', 'newVisit', focus, 'primary')}${btn('جدولة موعد', 'plan', focus)}</div></section><h2>سجل الطبيب</h2>` + (rows.map(visitRow).join('') || empty('لا توجد زيارات مسجلة.')); }
function statistics() { const s = Model.stats(visits().filter(v => (!from || v.data.day >= from) && (!to || v.data.day <= to) && (!area || get(v.data.doctor)?.data.region === area))); return heading('الإحصائيات') + `<div class="filters">${field('من', 'from', from, 'date')}${field('إلى', 'to', to, 'date')}${select('المنطقة', 'area', [['', 'جميع المناطق'], ...opts('region')], area)}</div><div class="grid">${[['زيارات مكتملة', s.count], ['أطباء تمت زيارتهم', s.doctors], ['أصناف موزعة', Object.keys(s.totals).length], ['عبوات عينات', s.units]].map(([k, v]) => `<div class="tile"><small>${k}</small><b>${num(v)}</b></div>`).join('')}</div><h2>العينات حسب الصنف</h2>` + (Object.entries(s.totals).sort((a, b) => b[1] - a[1]).map(([id, q]) => `<div class="row"><div class="product-line">${photoTag(id)}<strong>${esc(name(id))}</strong></div><span>${num(q)} عبوة</span></div>`).join('') || empty('لا توجد عينات ضمن هذه الفترة.')); }
function activity() { const mine = events.filter(e => e.owner === actor.id).slice().reverse(); return heading('آخر الأنشطة') + (mine.map(e => `<div class="row activity"><div><strong>${e.rev === 1 ? 'إضافة' : 'تعديل'} ${Model.labels[e.kind]} · ${esc(e.data.name || name(e.data.doctor))}</strong><small>${esc(new Date(e.at).toLocaleString('ar'))}</small></div>${e.kind === 'visit' ? btn('عرض', 'visit', e.id) : e.kind === 'doctor' || e.kind === 'region' ? btn('عرض', e.kind, e.id) : ''}</div>`).join('') || empty('ستظهر هنا التغييرات التي تحفظها.')); }
function render() {
    if (!actor) {
        start();
        return;
    }
    const nav = actor.role === 'admin' ? ['accounts', 'products', 'profile'] : ['today', 'doctors', 'regions', 'products', 'log', 'stats', 'profile'], active = page==='doctor'?'doctors':page==='region'?'regions':page;
    const display = get('profile-' + actor.id)?.data.name || actor.name;
    let body;
    if (page === 'today')
        body = calendar();
    else if (page === 'regions')
        body = regions();
    else if (page === 'region')
        body = region();
    else if (page === 'doctors')
        body = doctorsDirectory();
    else if (page === 'doctor')
        body = doctor();
    else if (page === 'stats')
        body = statistics();
    else if (page === 'log')
        body = activity();
    else if (page === 'accounts')
        body = adminAccountsPage();
    else if (page === 'products')
        body = catalog();
    else
        body = heading('حسابي') + `<section class="hero"><h2>${esc(display)}</h2><p dir="ltr">${esc(actor.user)}</p><div class="actions">${actor.role === 'rep' ? btn('تعديل الاسم', 'rename') + btn('إدارة مناطقي', 'nav', 'regions') : ''}${btn('تغيير كلمة المرور', 'password')}</div></section>`;
    root.innerHTML = `<div class="layout"><aside>${brand()}<nav>${nav.map(n => `<button type="button" data-act="nav" data-id="${n}" class="${n === active ? 'on' : ''}">${icon(n)}${pages[n]}</button>`).join('')}</nav><footer>${esc(display)}${btn('خروج', 'exit')}</footer></aside><section class="content"><div class="bar"><strong>مساحة الفريق / ${esc(display)}</strong><div class="actions">${btn('تحديث', 'refresh')}${btn('خروج', 'exit', '', 'mobile-exit')}</div></div>${body}</section></div>`;
    hydratePhotos(root);
    mountRegionMaps(root);
}
function editDoctor(id) { const r = get(id), d = r?.data || {}; if (!opts('region').length) {
    editRegion('');
    toast('أضف مدينة العيادة أولاً، ثم أضف الطبيب.');
    return;
} modal(r ? 'تعديل ملف الطبيب' : 'إضافة طبيب', field('اسم الطبيب', 'name', d.name, 'text', 'required') + select('مدينة العيادة', 'region', [['','اختر المدينة'],...opts('region')], d.region || (page==='region'?focus:directoryFilters.city),'required') + field('الاختصاص', 'specialty', d.specialty) + field('عنوان العيادة', 'address', d.address) + field('رابط خرائط العيادة', 'map', d.map, 'url', 'dir="ltr"'), async (f) => { const e = await write('doctor', r, f); focus = e.id; page = 'doctor'; }); }
function sampleRow(item) { const ps = list('product').filter(p => p.data.active || p.id === item?.product); return `<div class="sample">${select('الصنف', 'product', [['', 'اختر صنفاً'], ...ps.map(p => [p.id, p.data.name])], item?.product, 'required')}${field('الكمية', 'qty', item?.qty || 1, 'number', 'min="1" max="100000" required')}${btn('إزالة', 'drop')}<div class="sample-preview">${productDetail(item?.product)}</div></div>`; }
function editVisit(id, doc, status) {
    const r = get(id), d = r?.data || {}, doctors = opts('doctor');
    if (!doctors.length) {
        page = 'doctors';
        render();
        toast('أضف طبيباً أولاً.');
        return;
    }
    const state = status || d.status || 'done', newId = uid(), followId = uid();
    modal(r ? 'تفاصيل الزيارة' : state === 'planned' ? 'جدولة موعد' : 'تسجيل زيارة', select('الطبيب', 'doctor', doctors, d.doctor || doc) + select('الحالة', 'status', Object.entries(stateNames), state) + field('تاريخ الزيارة', 'day', d.day || day, 'date', 'required') + field('الوقت', 'time', d.time, 'time') + `<label>ملاحظات<textarea name="notes" maxlength="1500">${esc(d.notes)}</textarea></label><div id="samples"><h3>العينات المقدّمة</h3><div id="lines">${(d.items || []).map(sampleRow).join('')}</div><div class="actions">${btn('إضافة صنف', 'sample')}</div>${field('جدولة متابعة جديدة (اختياري)', 'follow', '', 'date')}</div>`, async (f, form) => {
        const items = f.status === 'done' ? [...form.querySelectorAll('.sample')].map(n => ({ product: n.querySelector('select').value, qty: Number(n.querySelector('input').value) })) : [];
        const data = { doctor: f.doctor, status: f.status, day: f.day, time: f.time, notes: f.notes, items };
        if (f.status === 'done' && f.follow) {
            if (f.follow < f.day)
                throw Error('يجب أن تكون المتابعة في تاريخ الزيارة أو بعده.');
            const first = { id: r?.id || newId, rev: r?.rev || 0, kind: 'visit', data }, second = { id: followId, rev: 0, kind: 'visit', data: { doctor: f.doctor, day: f.follow, status: 'planned', notes: '', items: [] } };
            const result=await rpc('visitAndFollow',token,first,second);
            events.push(...result);
            toast('حُفظت الزيارة وموعد المتابعة');
        }
        else
            await write('visit', r, data, newId);
    });
    const changeState = () => { const hidden = dialog.querySelector('[name=status]').value !== 'done'; dialog.querySelector('#samples').hidden = hidden; dialog.querySelectorAll('#samples input,#samples select').forEach(n => n.disabled = hidden); };
    dialog.querySelector('[name=status]').onchange = changeState;
    changeState();
}
async function act(action, id, button) {
    if(action==='clearDirectory'){clearDirectoryFilters();render();return;}
    if (action === 'day' || action === 'month') {
        if (action === 'day') day = id;
        else {
            const d = new Date(day+'T12:00:00');
            day = localDay(new Date(d.getFullYear(), d.getMonth()+Number(id), 1, 12));
        }
        render(); return;
    }
    if (action === 'exit') {
        await rpc('logout', token);
        actor = token = null;
        events = [];
        imageCache.clear();
        accounts=[];
        start();
        return;
    }
    if (action === 'close') {
        if (!pending)
            dialog.close();
        return;
    }
    if (action === 'nav' && id === 'accounts' && actor?.role !== 'admin') return;
    if (action === 'nav' || action === 'region' || action === 'doctor') {
        page = action === 'nav' ? id : action;
        focus = action === 'nav' ? '' : id;
        search = specialty = '';
        render();
        window.scrollTo(0, 0);
        return;
    }
    if (action === 'refresh') {
        await reload();
        render();
        toast('تم التحديث');
        return;
    }
    if (action === 'now') {
        day = localDay();
        render();
        return;
    }
    if (action === 'editRegion')
        editRegion(id);
    if (action === 'editDoctor')
        editDoctor(id);
    if (action === 'visit' || action === 'finish')
        editVisit(id, '', action === 'finish' ? 'done' : '');
    if (action === 'plan' || action === 'newVisit')
        editVisit('', id, action === 'plan' ? 'planned' : 'done');
    if (action === 'drop')
        button.closest('.sample').remove();
    if (action === 'sample') {
        if (!list('product').some(p => p.data.active)) {
            toast('لا توجد أصناف نشطة.');
            return;
        }
        dialog.querySelector('#lines').insertAdjacentHTML('beforeend', sampleRow());
    }
    if (portal === 'admin' && action === 'account')
        editAccount(id);
    if (portal === 'admin' && action === 'product')
        editProduct(id);
    if (action === 'rename') {
        const key = 'profile-' + actor.id, r = get(key);
        modal('تعديل الاسم', field('الاسم', 'name', r?.data.name || actor.name, 'text', 'required'), f => write('profile', r, f, key));
    }
    if (action === 'password') {
        modal('تغيير كلمة المرور', field('الحالية', 'old', '', 'password', 'required autocomplete="current-password"') + field('الجديدة', 'fresh', '', 'password', 'required minlength="12" autocomplete="new-password"'), async (f) => { const c = await rpc('challenge', actor.user), s = bytes(crypto.getRandomValues(new Uint8Array(16))); await rpc('password', token, await derive(f.old, c.salt), await derive(f.fresh, s), s); actor = token = null; events = []; toast('تم التغيير. سجّل الدخول مجدداً.'); });
    }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b)
    act(b.dataset.act, b.dataset.id, b).catch(fail); });
dialog.addEventListener('cancel', e => { if (pending)
    e.preventDefault(); });
root.addEventListener('change', e => { const v = e.target.value; if (e.target.id === 'day') {
    day = v || today;
}
else if (page==='doctors' && Object.hasOwn(directoryFilters,e.target.name)){directoryFilters[e.target.name]=v;if(e.target.name==='province')directoryFilters.city='';}
else if (e.target.name === 'area')
    area = v;
else if (e.target.name === 'from')
    from = v;
else if (e.target.name === 'to')
    to = v;
else if (e.target.name === 'specialty')
    specialty = v;
else
    return; render(); });
root.addEventListener('input', e => { if (e.target.name === 'search') {
    search = e.target.value;
    render();
    const f = root.querySelector('[name=search]');
    f.focus();
    f.setSelectionRange(search.length, search.length);
} });
/* Product images */
const imageCache = new Map();
function photoTag(id) {
    const p = get(id);
    return p?.data.photo ? `<img class="product-photo" data-product="${esc(id)}" alt="${esc('صورة ' + p.data.name)}">` : '';
}
function visitPhotos(v) {
    return '<div class="product-line">' + v.data.items.map(i => photoTag(i.product)).join('') + '</div>';
}
function productDetail(id) {
    const p = get(id);
    return p ? `<div class="product-line">${photoTag(id)}<p>${esc(p.data.info)}</p></div>` : '';
}
async function hydratePhotos(container) {
    const images = [...container.querySelectorAll('img[data-product]')];
    for (const img of images) {
        if (!img.isConnected || img.src)
            continue;
        const p = get(img.dataset.product);
        if (!p?.data.photo)
            continue;
        const key = p.data.photo;
        try {
            if (!imageCache.has(key)) {
                imageCache.set(key, rpc('productPhoto', token, p.id, key));
            }
            const src = await imageCache.get(key);
            if (src)
                img.src = src;
            else
                img.hidden = true;
        }
        catch {
            imageCache.delete(key);
            img.alt = 'تعذر تحميل صورة ' + p.data.name;
        }
    }
}
function catalog() {
    const admin = actor.role === 'admin';
    const cards = list('product').filter(p => admin || p.data.active).map(p => `<article class="tile product-card">${photoTag(p.id)}<h2>${esc(p.data.name)}</h2><p>${esc(p.data.info)}</p>${admin ? `<small>${p.data.active ? 'متاح للمندوبين' : 'مؤرشف'}</small>${btn('تعديل المنتج', 'product', p.id)}` : ''}</article>`);
    return heading('دليل الأصناف', admin ? btn('إضافة منتج', 'product', '', 'primary') : '') + (cards.length ? `<div class="grid">${cards.join('')}</div>` : empty('لا توجد أصناف متاحة حالياً.'));
}
dialog.addEventListener('change', e => {
    if (e.target.name === 'product') {
        const preview = e.target.closest('.sample').querySelector('.sample-preview');
        preview.innerHTML = productDetail(e.target.value);
        hydratePhotos(preview);
    }
});
start();
