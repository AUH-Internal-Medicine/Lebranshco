async function showAccess(){
    const admin=portal==='admin';
    if(!live){
        const configured=window.LEBRANSHCO_APP_URL || '';
        if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/[a-z0-9.-]+|a\/[a-z0-9.-]+\/macros)\/s\/[\w-]+\/exec$/.test(configured)){
            root.innerHTML=`<section class="panel">${brand()}<h2>خدمة الدخول غير متاحة</h2><p>يُرجى مراجعة مسؤول النظام لتفعيل الاتصال.</p></section>`;
            return;
        }
        const target = new URL(configured);
        if (admin) target.searchParams.set('portal', 'admin');
        const title = admin ? 'دخول الإدارة' : 'دخول المندوب';
        root.innerHTML = `<section class="panel">
            ${brand()}
            <h1>${title}</h1>
            <div class="actions"><a class="button primary" href="${esc(target.href)}">فتح شاشة الدخول</a></div>
            <details class="section">
                <summary>تعذّر فتح شاشة الدخول؟</summary>
                <p>إذا ظهرت رسالة من Google Drive، افتح رابط الدخول في نافذة خاصة لتجربة اتصال منفصل عن حسابات Google المفتوحة.</p>
            </details>
        </section>`;
        return;
    }
    const setup = admin && await rpc('needsAdminSetup');
    const title = setup ? 'إنشاء حساب المدير' : admin ? 'دخول الإدارة' : 'دخول المندوب';
    const input = (label, id, type, attributes) =>
        `<label for="access-${id}">${label}<input id="access-${id}" type="${type}" required ${attributes}></label>`;
    root.innerHTML = `<section class="access">
        <div class="access-brand">${brand()}<div><p>ليبرانشكو</p><h1>${admin ? 'إدارة الفريق' : 'مساحة المندوب'}</h1></div></div>
        <div class="access-form"><h2>${title}</h2>
            <form method="post">
                ${setup ? input('رمز التأسيس الخاص بالمالك', 'code', 'password', 'autocomplete="off"') : ''}
                ${input('اسم المستخدم', 'user', 'text', 'dir="ltr" autocomplete="username" maxlength="50"')}
                ${input('كلمة المرور', 'pw', 'password', setup ? 'minlength="12" autocomplete="new-password"' : 'autocomplete="current-password"')}
                ${setup ? input('تأكيد كلمة المرور', 'confirm', 'password', 'autocomplete="new-password"') : ''}
                <p role="status"></p><p role="alert" class="error"></p>
                <button type="submit" class="primary" disabled>${setup ? 'إنشاء الحساب' : 'تسجيل الدخول'}</button>
            </form>
        </div>
    </section>`;
    const form = root.querySelector('form'), button = form.querySelector('button');
    const status = form.querySelector('[role=status]'), error = form.querySelector('[role=alert]');
    const value = id => form.querySelector('#access-' + id).value;
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (button.disabled) return;
        button.disabled = true;
        error.textContent = '';
        status.textContent = 'جارٍ الاتصال بخدمة ليبرانشكو…';
        try {
            const user = value('user').trim().toLowerCase(), pwd = value('pw');
            if (!/^[a-z0-9._-]{3,50}$/.test(user)) throw Error('استخدم اسماً من ٣ إلى ٥٠ حرفاً لاتينياً أو رقماً أو . _ -');
            if (setup) {
                if (pwd !== value('confirm')) throw Error('كلمتا المرور غير متطابقتين.');
                const salt = bytes(crypto.getRandomValues(new Uint8Array(16))), proof = await derive(pwd, salt);
                await rpc('registerOwner', value('code').trim(), user, salt, proof);
                await showAccess();
                toast('تم إنشاء الحساب. سجّل الدخول.');
                return;
            }
            const c = await rpc('challenge', user);
            const result = await rpc('login', user, await derive(pwd, c.salt), c.bootstrap ? pwd : '', portal);
            status.textContent = 'جارٍ تحميل مساحة العمل…';
            token = result.token;
            actor = result.actor;
            await reload();
            openHome();
        } catch (err) {
            error.textContent = err.message || 'تعذر الاتصال بخدمة ليبرانشكو.';
        } finally {
            status.textContent = '';
            button.disabled = false;
        }
    });
    button.disabled = false;
}
