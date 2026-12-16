function editAccount(id) {
    const a = accounts.find(x => x.id === id);
    modal(a ? 'إدارة حساب المندوب' : 'إنشاء حساب مندوب', field('الاسم', 'name', a?.name, 'text', 'required') + field('اسم المستخدم', 'user', a?.user, 'text', `required dir="ltr" pattern="[a-zA-Z0-9._\\-]{3,50}" ${a ? 'readonly' : ''}`) + field(a ? 'كلمة مرور بديلة (اختيارية)' : 'كلمة المرور', 'pw', '', 'password', `minlength="12" autocomplete="new-password" ${a ? '' : 'required'}`) + select('الحساب', 'active', [['1', 'نشط'], ['0', 'معطّل']], a && !a.active ? '0' : '1'), async (f) => {
        const input = { id: a?.id || '', name: f.name.trim(), user: f.user.toLowerCase(), active: f.active === '1' };
        if (f.pw) {
            input.salt=bytes(crypto.getRandomValues(new Uint8Array(16)));
            input.proof=await derive(f.pw,input.salt);
        }
        await rpc('account',token,input);
        await reload();
        toast('حُفظ الحساب');
    });
}
async function preparePhoto(file) {
    if (!file || !file.size)
        return '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024)
        throw Error('اختر صورة JPG أو PNG أو WebP بحجم ١٢ ميغابايت أو أقل.');
    const url = URL.createObjectURL(file), img = new Image();
    try {
        img.src = url;
        await img.decode();
        const ratio = Math.min(1, 960 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/jpeg', .8).split(',')[1];
        if (!data || data.length > 1000000)
            throw Error('اختر صورة أصغر.');
        return data;
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
function editProduct(id) {
    const r = get(id), d = r?.data || {}, key = r?.id || uid();
    modal(r ? 'تعديل المنتج' : 'إضافة منتج', field('اسم المنتج', 'name', d.name, 'text', 'required maxlength="180"') +
        `<label>معلومات المنتج<textarea name="info" maxlength="2000">${esc(d.info)}</textarea></label>` +
        photoTag(id) +
        '<label>صورة المنتج<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><img id="selected-photo" class="product-photo" alt="معاينة الصورة المختارة" hidden>' +
        (d.photo ? '<label><span><input class="inline-check" name="remove" type="checkbox"> إزالة الصورة الحالية</span></label>' : '') +
        select('الحالة', 'active', [['1', 'متاح'], ['0', 'مؤرشف']], r && !d.active ? '0' : '1'), async (f, form) => {
        const upload = await preparePhoto(form.elements.photo.files[0]);
        const input = { kind: 'product', id: key, rev: r?.rev || 0, data: { name: f.name, info: f.info, active: f.active === '1' } };
        const e=await rpc('saveProduct',token,input,upload,!!f.remove);
        events.push(e);
        toast('حُفظ المنتج');
    });
    const file = dialog.querySelector('[name=photo]'), preview = dialog.querySelector('#selected-photo');
    file.onchange = async () => { try {
        const data = await preparePhoto(file.files[0]);
        preview.hidden = !data;
        if (data)
            preview.src = 'data:image/jpeg;base64,' + data;
    }
    catch (e) {
        file.value = '';
        preview.hidden = true;
        fail(e);
    } };
}
function adminAccountsPage(){
    const reps=accounts.filter(a=>a.role==='rep'), active=reps.filter(a=>a.active).length;
    const metrics=[[active,'مندوب نشط'],[reps.length-active,'حساب معطّل'],[list('product').filter(p=>p.data.active).length,'صنف متاح']];
    const summary=metrics.map(([v,label])=>`<div><b>${num(v)}</b><span>${label}</span></div>`).join('');
    const rows=reps.map(a=>`<div class="team-row"><div class="team-id"><span class="initial" aria-hidden="true">${esc(a.name.slice(0,1))}</span><div><strong>${esc(a.name)}</strong><small dir="ltr">${esc(a.user)}</small></div></div><span class="account-state">${a.active?'نشط':'معطّل'}</span>${btn('إدارة الحساب','account',a.id)}</div>`).join('');
    return heading('إدارة الفريق',btn('إنشاء حساب مندوب','account','','primary'))+`<section class="team-totals">${summary}</section><section class="team-table"><h2>حسابات المندوبين</h2>${rows||empty('أنشئ الحساب الأول لفريقك.')}</section>`;
}
