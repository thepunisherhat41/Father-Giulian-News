import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import edition from '../data/current-edition.json';
import media from '../data/media-current.json';
test.use({viewport:{width:390,height:844},deviceScaleFactor:1});
test.setTimeout(240000);
const base='http://127.0.0.1:3000/';
test('all edition cards and reader media on mobile',async({page})=>{
 mkdirSync('artifacts',{recursive:true});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base,{waitUntil:'domcontentloaded'});
 const shell=page.locator('[data-ui-theme="father-briefing-v8"]');
 await expect(shell).toBeVisible();
 expect(await shell.getAttribute('data-edition-date')).toBe(edition.editionDate);
 await expect(page.getByRole('region',{name:'Resumo das notícias'})).toBeVisible();
 await expect(page.locator('.fp-kpis')).toHaveCount(0);
 await page.getByRole('button',{name:'Ver edição completa →'}).click();
 const cards=page.locator('article[data-card-id]');
 await expect(cards).toHaveCount(edition.cards.length);
 const audit=[];
 for(let i=0;i<edition.cards.length;i++){
  const c=edition.cards[i],tile=cards.nth(i);
  await tile.scrollIntoViewIfNeeded();
  const img=tile.locator('img');
  await expect.poll(()=>img.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth>0&&el.naturalHeight>0),{timeout:16000}).toBe(true);
  const kind=await img.getAttribute('data-media-kind');
  if(Object.prototype.hasOwnProperty.call(media.photos,c.id)){expect(kind).toBe('photo');expect(await img.getAttribute('src')).toMatch(/^https:\/\//);}
  else {expect(kind).toBe('illustration');expect(await img.getAttribute('src')).toContain('/api/art?id=');}
  expect((await img.getAttribute('alt'))?.length).toBeGreaterThan(10);
  await tile.getByRole('button',{name:'Ler '+c.title,exact:true}).click();
  const reader=page.getByRole('dialog',{name:'Detalhes e fontes'});
  await expect(reader).toBeVisible();
  await expect(reader.getByRole('heading',{name:c.title,exact:true})).toBeVisible();
  await expect.poll(()=>reader.locator('img').evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth>0),{timeout:16000}).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const screenshot='artifacts/reel-'+String(i+1).padStart(2,'0')+'.png';
  await reader.screenshot({path:screenshot,animations:'disabled'});
  audit.push({id:c.id,kind,screenshot});
  await reader.getByRole('button',{name:'Fechar detalhes'}).click();
 }
 expect(errors).toEqual([]);
 writeFileSync('artifacts/mobile-qa.json',JSON.stringify({edition:edition.editionDate,count:audit.length,audit},null,2));
});
test('search, save, family, radio, quiz and Reels',async({page})=>{
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Ver edição completa →'}).click();
 const search=page.getByRole('searchbox',{name:'Buscar assuntos'});
 await search.fill('sertanejo');
 const radio=page.locator('article[data-card-id="sertanejo"]');
 await expect(radio).toBeVisible();
 await radio.getByRole('button',{name:/^Salvar /}).click();
 await search.fill('');
 await page.getByRole('navigation',{name:'Editorias'}).getByRole('button',{name:'Salvos',exact:true}).click();
 await expect(page.locator('article[data-card-id]')).toHaveCount(1);
 await radio.getByRole('button',{name:/^Ler /}).click();
 const dialog=page.getByRole('dialog');
 await expect(dialog.locator('.fm-playlist a')).toHaveCount(10);
 await expect(dialog.locator('.fm-playlist a').first()).toHaveAttribute('href',/^https:\/\/www.youtube.com\/results/);
 await dialog.getByRole('button',{name:'Fechar detalhes'}).click();
 await page.getByRole('navigation',{name:'Editorias'}).getByRole('button',{name:'Descobertas',exact:true}).click();
 const q=edition.cards.find(c=>c.quiz);
 if(!q?.quiz)throw Error('missing quiz');
 await page.locator('article[data-card-id="'+q.id+'"]').getByRole('button',{name:/^Ler /}).click();
 await dialog.getByRole('button',{name:q.quiz.options[q.quiz.answer],exact:true}).click();
 await expect(dialog.getByRole('status')).toContainText('Acertou!');
 await dialog.getByRole('button',{name:'Fechar detalhes'}).click();
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Início'}).click();
 await page.getByRole('button',{name:'Modo Reels'}).click();
 await expect(page.locator('.fm-reels-mode')).toBeVisible();
 await dialog.getByRole('button',{name:'Próxima →'}).click();
 await expect(dialog.getByRole('heading',{name:edition.cards[1].title,exact:true})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(dialog).not.toBeVisible();
 await page.getByRole('button',{name:'Abrir menu'}).click();
 await expect(page.getByRole('complementary',{name:'Menu lateral'})).toHaveClass(/fp-open/);
 await page.getByRole('navigation',{name:'Módulos'}).getByRole('button',{name:/Rádio do vô/}).click();
 await expect(page.locator('article[data-card-id]')).toHaveCount(1);
 await expect(page.locator('article[data-card-id="sertanejo"]')).toBeVisible();
 await page.getByRole('button',{name:'Alternar tema'}).click();
 await expect(page.locator('.fm-night')).toBeVisible();
});
test('desktop and small screen layout',async({page})=>{
 mkdirSync('artifacts',{recursive:true});
 for(const viewport of [{width:1440,height:900},{width:320,height:640}]){
  await page.setViewportSize(viewport);await page.goto(base,{waitUntil:'domcontentloaded'});
  await expect(page.locator('.fb-briefing')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'artifacts/magazine-'+viewport.width+'.png',animations:'disabled'});
 }
});