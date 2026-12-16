let mapsLoading;
function loadMaps() {
    if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
    if (!window.LEBRANSHCO_MAPS_KEY) return Promise.reject(Error('تعذر تفعيل عرض الخريطة.'));
    if (!mapsLoading) mapsLoading = new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        const finish=err=>{clearTimeout(timer);if(err){mapsLoading=null;script.remove();reject(Error(err));}else resolve(window.google.maps);};
        const timer=setTimeout(()=>finish('تعذر الاتصال بخرائط Google.'),18000);
        window.lebranshcoMapReady=()=>finish();
        script.async=true;
        script.onerror=()=>finish('تعذر تحميل خرائط Google.');
        script.src='https://maps.googleapis.com/maps/api/js?loading=async&language=ar&callback=lebranshcoMapReady&key='+encodeURIComponent(window.LEBRANSHCO_MAPS_KEY);
        document.head.appendChild(script);
    });
    return mapsLoading;
}
function regionSilhouette(region) {
    const points=region?.data.outline;
    if (!points?.length) return '';
    const xs=points.map(p=>p.lng*Math.cos(points[0].lat*Math.PI/180)), ys=points.map(p=>p.lat);
    const left=Math.min(...xs),top=Math.max(...ys),width=Math.max(...xs)-left,height=top-Math.min(...ys);
    const scale=80/Math.max(width,height,1e-10);
    const poly=points.map((_,i)=>((xs[i]-left-width/2)*scale+50).toFixed(2)+'% '+((top-ys[i]-height/2)*scale+50).toFixed(2)+'%').join(',');
    return `<span class="territory-plan" aria-label="مخطط حدود المنطقة"><i style="clip-path:polygon(${poly})"></i></span>`;
}
function regionMapBlock(r) {
    if (r?.data.province) {
        const target = new URL('https://www.google.com/maps/search/');
        target.searchParams.set('api','1');
        target.searchParams.set('query',[r.data.name,'محافظة '+r.data.province,'سوريا'].join('، '));
        if(r.data.boundary)target.searchParams.set('query_place_id',r.data.boundary.placeId);
        const link=`<a class="button" href="${esc(target.href)}" target="_blank" rel="noopener">فتح ${esc(r.data.name)} في خرائط Google</a>`;
        return link+(window.LEBRANSHCO_MAPS_KEY?`<section class="region-map" data-region-map="${esc(r.id)}"></section>`:'');
    }
    if(!r?.data.outline && !r?.data.boundary) return `<p class="empty">يمكن تحديد حدود هذه المنطقة من «تعديل المنطقة».</p>`;
    const external=r.data.boundary?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(r.data.name)+'&query_place_id='+encodeURIComponent(r.data.boundary.placeId):'';
    return (external?`<a class="map-link" href="${esc(external)}" target="_blank" rel="noopener">فتح المنطقة في خرائط Google</a>`:'')+`<section class="region-map" data-region-map="${esc(r.id)}">${regionSilhouette(r)}<small>${r.data.boundary?'حدود Google Maps · '+esc(r.data.name):'مخطط نطاق الزيارات المحفوظ'}</small></section>`;
}
function fitPolygon(m,map,points) {
    const bounds=new m.LatLngBounds();
    points.forEach(p=>bounds.extend(p));
    map.fitBounds(bounds,32);
}
function mapStyle(m,map,points,editable=false){
    return new m.Polygon({map,paths:points,editable,clickable:editable,strokeColor:'#006d58',strokeOpacity:1,strokeWeight:3,fillColor:'#35b586',fillOpacity:.32});
}
async function mountRegionMaps(container) {
    for(const node of container.querySelectorAll('[data-region-map]')){
        if(!window.LEBRANSHCO_MAPS_KEY)continue;
        try{
            const m=await loadMaps();if(!node.isConnected)continue;
            const {outline:points,boundary,name,province}=get(node.dataset.regionMap).data;
            const map=new m.Map(node,{mapId:window.LEBRANSHCO_MAP_ID||undefined,mapTypeControl:false,streetViewControl:false});
            if(boundary){
                const result=await new m.Geocoder().geocode({placeId:boundary.placeId});
                map.fitBounds(result.results[0].geometry.viewport);
                if (!window.LEBRANSHCO_MAP_ID) continue;
                const layer=map.getFeatureLayer(boundary.type);
                layer.style=({feature})=>feature.placeId===boundary.placeId?boundaryPaint:null;
            }else if(points){mapStyle(m,map,points);fitPolygon(m,map,points);}
            else {
                const {results}=await new m.Geocoder().geocode({address:name+'، محافظة '+province+'، سوريا',componentRestrictions:{country:'SY'}});
                if(!results.length)throw Error('تعذر العثور على المدينة.');
                map.fitBounds(results[0].geometry.viewport);
            }
        }catch(e){if(node.isConnected){const msg=document.createElement('small');msg.textContent=e.message;node.append(msg);}}
    }
}
const boundaryPaint={strokeColor:'#07694d',strokeWeight:3,fillColor:'#36a678',fillOpacity:.34};
function editRegion(id){
    const r=get(id),previous=r?.data||{};
    let selected=null,version=0;
    modal(r?'ربط مدينة التغطية بخرائط Google':'إضافة مدينة من خرائط Google',
        field('ابحث عن المدينة أو البلدة','query',[previous.name,previous.province].filter(Boolean).join('، '),'search','required minlength="2" maxlength="150"')+
        '<button type="button" id="city-search">بحث في خرائط Google</button><div id="city-results" aria-live="polite"></div>',
        async()=>{if(!selected)throw Error('اختر إحدى نتائج البحث.');await write('region',r,selected);});
    const form=dialog.querySelector('form'), result=form.querySelector('#city-results'), save=form.querySelector('.primary');
    save.disabled=true;
    const reset=()=>{selected=null;save.disabled=true;version++;result.replaceChildren();};
    form.elements.query.oninput=reset;
    async function search(){
        reset();const current=version,query=form.elements.query.value.trim();
        if(query.length<2){result.textContent='اكتب حرفين على الأقل.';return;}
        result.textContent='جارٍ البحث في خرائط Google…';
        try {
            const cities=await rpc('searchCities',token,query);
            if(current!==version || !result.isConnected)return;
            result.textContent=cities.length?'اختر المدينة المطابقة':'لم تظهر مدينة مطابقة. جرّب اسم المدينة مع المحافظة.';
            for(const city of cities){
                const b=document.createElement('button');b.type='button';b.textContent=city.address;
                b.onclick=()=>{selected=city;save.disabled=false;result.textContent=city.address;};result.append(b);
            }
        }catch(e){if(current===version)result.textContent=e.message||'تعذر البحث. أعد المحاولة.';}
    }
    form.querySelector('#city-search').onclick=search;
    form.elements.query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search();}};
}
