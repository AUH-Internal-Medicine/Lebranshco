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
    const setup=admin && await rpc('needsAdminSetup');
    const title=setup?'إنشاء حساب المدير':admin?'دخول الإدارة':'دخول المندوب';
    root.innerHTML=`<section class="access"><div class="access-brand">${brand()}<div><p>ليبرانشكو</p><h1>${admin?'إدارة الفريق':'مساحة المندوب'}</h1></div></div><div class="access-form"><h2>${title}</h2><form>${setup?field('رمز التأسيس الخاص بالمالك','code','','password','required autocomplete="off"'):''}${field('اسم المستخدم','user','','text','required dir="ltr" autocomplete="username" maxlength="50"')}${field('كلمة المرور','pw','','password',setup?'required minlength="12" autocomplete="new-password"':'required autocomplete="current-password"')}${setup?field('تأكيد كلمة المرور','confirm','','password','required autocomplete="new-password"'):''}<p role="alert" class="error"></p><button class="primary">${setup?'إنشاء الحساب':'تسجيل الدخول'}</button></form></div></section>`;
    root.querySelector('form').onsubmit=async e=>{
        e.preventDefault();const form=e.target, button=form.querySelector('button');
        button.disabled=true;
        try{
            const user=form.elements.user.value.trim().toLowerCase(),pwd=form.elements.pw.value;
            if(!/^[a-z0-9._-]{3,50}$/.test(user))throw Error('استخدم اسماً من ٣ إلى ٥٠ حرفاً لاتينياً أو رقماً أو . _ -');
            if(setup){
                if(pwd!==form.elements.confirm.value)throw Error('كلمتا المرور غير متطابقتين.');
                const salt=bytes(crypto.getRandomValues(new Uint8Array(16))),proof=await derive(pwd,salt);
                await rpc('registerOwner',form.elements.code.value.trim(),user,salt,proof);
                await showAccess();toast('تم إنشاء الحساب. سجّل الدخول.');return;
            }
            const c=await rpc('challenge',user);
            const result=await rpc('login',user,await derive(pwd,c.salt),c.bootstrap?pwd:'',portal);
            token=result.token;actor=result.actor;
            await reload();openHome();
        }catch(err){fail(err);}finally{button.disabled=false;}
    };
}
