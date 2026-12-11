(() => {
  const assetsBase = new URL('./assets/coloring/', document.currentScript.src);
  const categories = [
    ['all', '🌈 전체'],
    ['animals', '🐾 동물'],
    ['sea', '🐠 바다'],
    ['nature', '🌿 자연'],
    ['fantasy', '🦄 상상'],
    ['food', '🍎 음식'],
    ['mandala', '🌀 만다라'],
    ['seasonal', '🎄 계절'],
    ['characters', '🎭 캐릭터']
  ];
  const names = {
    alpaca:'알파카', abstract_mandala:'추상 만다라', abstract_mandala_1:'꽃 만다라',
    a_is_for_airplane:'비행기', b_is_for_bird:'새', bear_with_flower:'꽃 곰',
    bitten_apple:'한 입 베어 문 사과', boy_surfer:'파도 타는 아이',
    bunny_and_eggs:'토끼와 달걀', butterfly_tattoo:'나비', c_is_for_cake:'케이크',
    camel:'낙타', chibi_princess:'꼬마 공주', celtic_mandala:'켈트 만다라',
    celtic_ornament_book_of_kells:'켈트 문양', cartoon_frog:'개구리',
    creazilla_dragon:'용', cute_butterfly:'나비', cute_butterfly_flies_over_pumpkin:'호박 위 나비',
    cute_cow:'아기 소', cute_horse:'말', d_is_for_donut:'도넛', donkey:'당나귀',
    dove:'비둘기', dragon:'용', e_is_for_egg:'달걀', easter_basket:'부활절 바구니',
    easter_egg:'부활절 달걀', easter_egg_with_stars:'별 달걀', elephant_mandala:'코끼리 만다라',
    fairy_tattoo:'요정', five_pointed_star:'별', flowers_with_paisley_patterns:'꽃무늬',
    fishing_fish:'물고기', gingerbread_man:'진저브레드', grape:'포도',
    hasma:'하므사 문양', heart:'하트', horse_caricature:'말', hummingbird:'벌새',
    jellyfish:'해파리', juice_and_cake:'주스와 케이크', kawaii_unicorn_cloud:'구름 유니콘',
    knight_on_horse:'말 탄 기사', ladybug_on_leaf:'잎사귀 위 무당벌레',
    little_pony:'꼬마 조랑말', locked_heart:'장식 하트', mandala_pattern_1:'만다라 무늬',
    mandala_pattern_2:'만다라 무늬', mosaic_heart:'모자이크 하트', octo:'문어',
    octopus:'문어', owl:'부엉이', p_is_for_princess:'공주', peace_dove_by_picasso:'평화의 비둘기',
    poppies_coloring_page:'양귀비꽃', pumpkin:'호박', s_s_edmund_fitzgerald:'배',
    santa_and_rudolf:'산타와 루돌프', shark_jaws:'상어', sleeping_cat:'잠자는 고양이',
    snowman:'눈사람', spring_bird:'봄의 새', spring_flowers:'봄꽃', spring_rain:'봄비',
    summer_beach:'여름 바닷가', sun_mandala:'해님 만다라', sun_mandala_2:'해님 무늬',
    square:'네모', tessellation_with_triangle_and_square:'도형 무늬',
    trees:'나무', two_easter_bunnies:'토끼 두 마리', zentangle_fruits_and_chalice:'과일 장식'
  };
  const categoryLabels = {
    animals:'동물', sea:'바다', nature:'자연', fantasy:'상상', food:'음식',
    flowers:'꽃', mandala:'만다라', seasonal:'계절', characters:'캐릭터', shapes:'도형', letters:'글자', art:'그림'
  };
  const nav = document.querySelector('.categories');
  nav.innerHTML = categories.map(([id,label],i)=>'<button class="cat '+(i===0?'active':'')+'" data-cat="'+id+'">'+label+'</button>').join('');
  document.querySelector('.section-head h2').textContent='마음에 드는 도안을 골라요';
  document.querySelector('.section-head p').textContent='75개의 선화 도안 · 톡 눌러 색칠하기';
  document.querySelector('#allBooks').textContent='전체 도안';
  const credit=document.createElement('p');
  credit.className='art-credit';
  credit.innerHTML='도안 그림: <a href="https://github.com/pavelkukov/coloring-pages" target="_blank" rel="noreferrer">Pavel Kukov · Coloring Pages</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>';
  document.querySelector('.footer-note').before(credit);
  const creditStyle=document.createElement('style');
  creditStyle.textContent='.art-credit{text-align:center;color:#8091a0;font-size:12px;margin:20px 0 0}.art-credit a{color:#607e92;text-decoration:underline;text-underline-offset:2px}.book-art{background:#fff!important}.book-art img{display:block;width:100%;height:100%;object-fit:contain;padding:14px}';
  document.head.append(creditStyle);

  let pages=[];
  function categoryFor(page) {
    const source=page.categories||[];
    const result=new Set();
    if(source.includes('characters'))result.add('characters');
    if(source.some(x=>['animals','bear','birds','bird','insects','ladybug','camel','horse','alpaca','frog','jellyfish','octopus','cat'].includes(x)))result.add('animals');
    if(source.some(x=>['sea','underwater','beach','surf','ships'].includes(x)))result.add('sea');
    if(source.some(x=>['spring','flowers','trees','landscape','rain','poppies'].includes(x)))result.add('nature');
    if(source.some(x=>['magic-animals','dragon','unicorn','princess','fairy','knight'].includes(x)))result.add('fantasy');
    if(source.some(x=>['fruits','apple','grape','cake','vegetables','pumpkin','egg'].includes(x)))result.add('food');
    if(source.includes('mandala')||source.includes('zentangle'))result.add('mandala');
    if(source.some(x=>['christmas','easter','snow','summer'].includes(x)))result.add('seasonal');
    if(source.some(x=>['shapes','heart','mosaic'].includes(x)))result.add('shapes');
    if(source.includes('letters'))result.add('letters');
    if(source.includes('artworks')||source.includes('artwork'))result.add('art');
    return [...result];
  }
  function getTitle(filename) {
    const key=filename.replace(/\.svg$/,'');
    return names[key]||key.replace(/_/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
  }
  function renderBooks(filter='all') {
    const shown=pages.filter(page=>filter==='all'||page.uiCategories.includes(filter));
    const grid=document.querySelector('#books');
    if(!pages.length){grid.innerHTML='<p>도안 목록을 불러오는 중이에요…</p>';return}
    if(!shown.length){grid.innerHTML='<p>이 분류에 도안이 없어요.</p>';return}
    grid.innerHTML=shown.map(page=>{
      const image=assetUrl(page.file);
      const sub=page.categories.map(x=>categoryLabels[x]).filter(Boolean).slice(0,2).join(' · ')||'색칠 도안';
      const area=page.difficulty?.totalAreas;
      return '<button class="book" data-file="'+page.file+'" aria-label="'+page.title+' 도안 열기"><div class="book-art"><img loading="lazy" src="'+image+'" alt=""></div><div class="book-info"><div><h3>'+page.title+'</h3><p>'+sub+(area?' · '+area+'곳':'')+'</p></div><span class="arrow">›</span></div></button>';
    }).join('');
    grid.querySelectorAll('.book').forEach(button=>button.onclick=()=>openPage(button.dataset.file));
  }
  function openPage(file) {
    const page=pages.find(item=>item.file===file);
    if(!page)return;
    const src=assetUrl(file);
    if(location.protocol==='file:'){
      const customSource=window.coloringCustomSvgSources?.[file]||window.coloringCustomImageSources?.[file];
      if(customSource){window.openColoringTemplate(customSource,page.title);return}
      loadOfflineTemplates().then(()=>window.openColoringTemplate(window.coloringSvgSources[file],page.title))
        .catch(()=>alert('오프라인 도안 파일을 읽지 못했어요.'));
    }else window.openColoringTemplate(src,page.title);
  }
  function assetUrl(path) {
    return new URL(path.split('/').map(encodeURIComponent).join('/'),assetsBase).href;
  }
  let offlineTemplatesPromise;
  function loadOfflineTemplates(){
    if(window.coloringSvgSources)return Promise.resolve();
    if(!offlineTemplatesPromise)offlineTemplatesPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('offline-templates.js',assetsBase).href;
      script.onload=resolve;script.onerror=()=>reject(new Error('Offline template bundle failed to load'));
      document.head.append(script);
    });
    return offlineTemplatesPromise;
  }
  nav.querySelectorAll('.cat').forEach(button=>button.onclick=()=>{
    nav.querySelectorAll('.cat').forEach(x=>x.classList.toggle('active',x===button));
    renderBooks(button.dataset.cat);
  });
  document.querySelector('#allBooks').onclick=()=>{
    nav.querySelectorAll('.cat').forEach(x=>x.classList.toggle('active',x.dataset.cat==='all'));
    renderBooks('all');
  };
  const collectionPromise=window.coloringCollection
    ? Promise.resolve(window.coloringCollection)
    : fetch(new URL('collection.json',assetsBase)).then(response=>{
        if(!response.ok)throw new Error('collection unavailable');
        return response.json();
      });
  const customPromise=location.protocol==='file:'
    ? new Promise(resolve=>{
        if(window.coloringCustomCollection){resolve(window.coloringCustomCollection);return}
        const script=document.createElement('script');
        script.src=new URL('custom/offline.js',assetsBase).href;
        script.onload=()=>resolve(window.coloringCustomCollection||[]);
        script.onerror=()=>resolve([]);
        document.head.append(script);
      })
    : fetch(new URL('custom/manifest.json',assetsBase))
        .then(response=>response.ok?response.json():[])
        .catch(()=>[]);
  Promise.all([collectionPromise,customPromise]).then(([collection,custom])=>{
    const customEntries=Array.isArray(custom)
      ? custom.map(({file,...meta})=>[file,meta])
      : Object.entries(custom);
    pages=Object.entries({...collection,...Object.fromEntries(customEntries)}).map(([file,meta])=>({
      file,title:meta.title||getTitle(file),...meta,uiCategories:categoryFor(meta)
    }));
    document.querySelector('.section-head p').textContent=pages.length+'개의 선화 도안 · 톡 눌러 색칠하기';
    renderBooks('all');
  }).catch(()=>{
    document.querySelector('#books').innerHTML='<p>도안 목록을 불러오지 못했어요. 페이지를 새로고침해 주세요.</p>';
  });
})();
