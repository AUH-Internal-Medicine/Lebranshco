/* Shared by the browser preview and the Apps Script service. */
const Model = (() => {
    const labels = { region: 'منطقة', doctor: 'طبيب', product: 'صنف', visit: 'زيارة', profile: 'ملف المندوب' };
    function check(ok, message) { if (!ok)
        throw Error(message); }
    function clean(value, max = 180, required = true) {
        const text = String(value ?? '').trim();
        check((!required || text) && text.length <= max, 'تحقق من الحقول المطلوبة وطول النص.');
        return text;
    }
    function latest(events) {
        const map = new Map();
        for (const e of events)
            map.set(e.id, e);
        return [...map.values()];
    }
    function visible(events, actor) {
        return events.filter(e => e.kind === 'product' || e.owner === actor.id);
    }
    function change(events, actor, input, now) {
        const { kind, id, rev, data } = input;
        check(Object.hasOwn(labels, kind) && /^[a-zA-Z0-9-]{1,80}$/.test(id), 'طلب غير صالح.');
        check(kind === 'product' ? actor.role === 'admin' : actor.role === 'rep', 'صلاحية غير كافية.');
        const rows = latest(events), old = rows.find(e => e.id === id);
        check(!old || (old.kind === kind && (kind === 'product' || old.owner === actor.id)), 'السجل غير متاح.');
        check((old?.rev || 0) === rev, 'تغيّر السجل منذ فتحه. حدّث الصفحة ثم أعد التعديل.');
        const own = visible(rows, actor);
        const ref = (k, v) => own.find(r => r.kind === k && r.id === v);
        let d;
        if (['region', 'product', 'profile'].includes(kind)) {
            d = { name: clean(data.name) };
            if (kind === 'region') {
                d.province = clean(data.province,100);
                const place = data.boundary;
                check(place?.type === 'LOCALITY' && typeof place.placeId === 'string' && /^[A-Za-z0-9_-]{1,255}$/.test(place.placeId),'اختر المدينة من نتائج خرائط Google.');
                check(!own.some(r=>r.kind==='region' && r.id!==id && r.data.boundary?.placeId===place.placeId),'المدينة مضافة إلى مناطقك.');
                d.boundary={type:'LOCALITY',placeId:place.placeId};
            }
            if (kind === 'profile')
                check(id === 'profile-' + actor.id, 'ملف غير صالح.');
            if (kind === 'product') {
                d.active = data.active !== false;
                d.info = clean(data.info ?? old?.data.info, 2000, false);
                d.photo = old?.data.photo || '';
            }
            if (kind !== 'profile')
                check(!own.some(r => r.kind === kind && r.id !== id && r.data.name === d.name && (kind !== 'region' || r.data.province === d.province)), 'الاسم مستخدم بالفعل.');
        }
        else if (kind === 'doctor') {
            check(ref('region', data.region), 'اختر منطقة من مناطقك.');
            d = { name: clean(data.name), region: data.region, specialty: clean(data.specialty, 120, false), address: clean(data.address, 300, false), map: clean(data.map, 1500, false) };
            check(!d.map || /^https:\/\/[^\s]+$/i.test(d.map), 'أدخل رابط خريطة يبدأ بـ https://');
        }
        else {
            check(ref('doctor', data.doctor), 'اختر طبيباً من قائمتك.');
            const date = new Date(data.day + 'T12:00:00Z');
            check(/^\d{4}-\d{2}-\d{2}$/.test(data.day) && !isNaN(date) && date.toISOString().slice(0, 10) === data.day, 'تاريخ غير صالح.');
            check(!data.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(data.time), 'وقت غير صالح.');
            check(['planned', 'done', 'cancelled'].includes(data.status), 'حالة غير صالحة.');
            check(Array.isArray(data.items) && data.items.length <= 100, 'قائمة أصناف غير صالحة.');
            const items = [], used = new Set();
            for (const item of data.items) {
                const p = ref('product', item.product);
                check(p && (p.data.active || old?.data.items.some(i => i.product === p.id)) && !used.has(p.id), 'صنف مكرر أو غير متاح.');
                check(Number.isSafeInteger(item.qty) && item.qty > 0 && item.qty <= 100000, 'أدخل كمية صحيحة موجبة.');
                used.add(p.id);
                items.push({ product: p.id, qty: item.qty });
            }
            check(data.status === 'done' || !items.length, 'تُسجّل العينات عند إتمام الزيارة.');
            d = { doctor: data.doctor, day: data.day, time: data.time || '', status: data.status, notes: clean(data.notes, 1500, false), items };
        }
        return { id, kind, owner: kind === 'product' ? 'shared' : actor.id, rev: rev + 1, at: now, data: d };
    }
    function stats(visits) {
        const done = visits.filter(v => v.data.status === 'done'), totals = Object.create(null);
        for (const v of done)
            for (const i of v.data.items)
                totals[i.product] = (totals[i.product] || 0) + i.qty;
        return { count: done.length, doctors: new Set(done.map(v => v.data.doctor)).size, totals, units: Object.values(totals).reduce((a, b) => a + b, 0) };
    }
    function googleCities(results) {
        return results.flatMap(hit=>{
            const component=type=>hit.address_components.find(c=>c.types.includes(type));
            if (!hit.place_id || !hit.types.some(t=>['locality','postal_town'].includes(t)) || component('country')?.short_name!=='SY') return [];
            const city=component('locality') || component('postal_town'), province=component('administrative_area_level_1');
            if(!city || !province)return [];
            return [{name:city.long_name,province:province.long_name.replace(/^محافظة\s+/,''),boundary:{type:'LOCALITY',placeId:hit.place_id},address:hit.formatted_address}];
        });
    }
    return { googleCities, latest, visible, change, stats, labels };
})();
