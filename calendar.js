function monthGrid(selected, records) {
    const anchor = new Date(selected + 'T12:00:00');
    const year = anchor.getFullYear(), month = anchor.getMonth();
    const first = new Date(year, month, 1, 12), length = new Date(year, month + 1, 0).getDate();
    const counts = new Map();
    for (const {data} of records) {
        if (data.status === 'planned') counts.set(data.day, (counts.get(data.day) || 0) + 1);
    }
    const cells = Array.from({length:(first.getDay()+1)%7}, () => '<span class="pad"></span>');
    for (let n=1; n<=length; n++) {
        const date = localDay(new Date(year, month, n, 12)), count = counts.get(date) || 0;
        const classes = ['cal-day', count?'booked':'', date===today?'today':'', date===selected?'selected':''].join(' ');
        cells.push(`<button class="${classes}" data-act="day" data-id="${date}" aria-pressed="${date===selected}" aria-label="${esc(dateText(date))}، ${num(count)} مواعيد مجدولة"><b>${num(n)}</b>${count?`<span class="cal-count">${num(count)}</span>`:''}</button>`);
    }
    while (cells.length%7) cells.push('<span class="pad"></span>');
    return `<section class="month-sheet"><header class="split"><h2>${anchor.toLocaleDateString('ar-SY',{month:'long',year:'numeric'})}</h2><div class="month-controls">${btn('السابق','month','-1')}${btn('اليوم','now')}${btn('التالي','month','1')}</div></header><div class="weekdays">${['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'].map(x=>'<span>'+x+'</span>').join('')}</div><div class="month-grid">${cells.join('')}</div><p class="legend"><i></i> موعد مجدول <i></i> اليوم المحدد</p></section>`;
}
function calendar() {
    const records=visits(), rows=records.filter(v=>v.data.day===day).sort((a,b)=>(a.data.time||'99').localeCompare(b.data.time||'99'));
    const next=rows.find(v=>v.data.status==='planned'),last=next&&prior(next.data.doctor,day);
    const nextCard=next?`<article class="appointment"><small>أول موعد مجدول</small><time dir="ltr">${esc(next.data.time||'—')}</time><h2>${esc(name(next.data.doctor))}</h2><p>${esc(get(next.data.doctor)?.data.address)}</p>${last?`<div class="previous"><small>عينات آخر زيارة · ${esc(dateText(last.data.day))}</small><p>${esc(prettyItems(last))}</p>${visitPhotos(last)}</div>`:''}<div class="actions">${btn('إتمام الزيارة','finish',next.id,'primary')}${btn('تعديل الموعد','visit',next.id)}${btn('ملف الطبيب','doctor',next.data.doctor)}</div></article>`:'';
    return heading('رزنامة الزيارات',btn('تسجيل زيارة','newVisit','','primary')+btn('جدولة موعد','plan'))+
      `<div class="planner">${monthGrid(day,records)}<section class="day-agenda"><header><small>برنامج اليوم المحدد</small><h2>${esc(dateText(day))}</h2></header>${nextCard}${rows.filter(v=>v!==next).map(visitRow).join('')}${rows.length?'':empty('لا توجد زيارات في هذا اليوم.')}</section></div>`;
}
