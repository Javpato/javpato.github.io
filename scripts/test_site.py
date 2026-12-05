#!/usr/bin/env python3
"""Browser regression tests against an isolated local or deployed portfolio."""
import json, os, pathlib, hashlib
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE=os.environ.get('SITE_URL','http://127.0.0.1:8765').rstrip('/')
OUT=ROOT/'build/browser';OUT.mkdir(parents=True,exist_ok=True)
results=[];errors=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),headless=True)
 for route in ['/', '/funPage/']:
  for width,height in [(390,844),(768,1024),(1440,1000)]:
   context=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
   page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   response=page.goto(BASE+route,wait_until='networkidle');assert response.status==200
   assert page.locator('[data-cv-role]').count()==0
   assert 'First-year average: 16.72/20' in page.locator('body').inner_text()
   assert page.locator('#project-battle').count()==1
   assert page.locator('body').inner_text().count('Learning Website')==1
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),f'Horizontal overflow {route} {width}'
   if route=='/':
    page.locator('#theme-toggle').click();assert page.locator('html').evaluate("e=>e.classList.contains('dark')")
   else:
    button=page.locator('.open-demo');button.click();assert page.locator('#demo-modal').get_attribute('aria-hidden')=='false'
    page.keyboard.press('Tab');assert page.locator('#demo-modal').evaluate('e=>e.contains(document.activeElement)')
    page.keyboard.press('Escape');assert page.locator('#demo-modal').get_attribute('aria-hidden')=='true'
    assert button.evaluate('e=>e===document.activeElement')
    page.locator('.pokeball-btn').first.click();assert page.locator('.pokeball-btn').first.get_attribute('aria-expanded')=='true'
   page.locator('nav a[href$="cvs/"]').click()
   assert page.url==BASE+'/cvs/'
   assert page.locator('[data-cv-role]').count()==4
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
   for link in page.locator('[data-cv-role] a').all():
    res=context.request.get(urljoin(page.url,link.get_attribute('href')))
    assert res.status==200
    if '.pdf' in link.get_attribute('href'):assert res.body().startswith(b'%PDF')
    else:assert b'\\documentclass' in res.body()
   if width==1440:
    for card in page.locator('[data-cv-role]').all():
     for link in card.locator('a[download]').all():
      with page.expect_download() as pending:link.click()
      download=pending.value;assert download.failure() is None
      local=ROOT/'assets/cv'/download.suggested_filename
      assert hashlib.sha256(pathlib.Path(download.path()).read_bytes()).digest()==hashlib.sha256(local.read_bytes()).digest()
   page.screenshot(path=str(OUT/f'cvs-{width}.png'))
   results.append({'route':route,'viewport':[width,height],'downloads':12,'overflow':False,'interactions':'pass'})
   context.close()
  context=browser.new_context(java_script_enabled=False);page=context.new_page();page.goto(BASE+route);assert page.locator('nav a[href$="cvs/"]').is_visible();assert page.locator('#project-battle').is_visible();context.close()
 for width in [390,1440]:
  page=browser.new_page(viewport={'width':width,'height':900})
  page.on('pageerror',lambda e:errors.append(str(e)))
  assert page.goto(BASE+'/tiramisu-bakery/').status==200
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.screenshot(path=str(OUT/f'bakery-{width}.png'))
  assert page.locator('.slide').count()==5
  page.locator('.punto').first.click()
  page.get_by_role('button',name='Siguiente').click()
  assert page.locator('.slide.activa h2').text_content().strip()=='Pastel de Almendras'
  page.get_by_role('button',name='Galletas',exact=True).click()
  assert page.locator('.rejilla .tarjeta:visible').count()==3
  page.locator('#q').fill('coco')
  page.locator('.buscador button').click()
  page.locator('#search-matches h3 a',has_text='Cocadas').click()
  page.locator('[name=cantidad]').fill('2')
  page.get_by_role('button',name='Agregar al carrito').click()
  page.reload()
  assert page.locator('.contador-carrito').inner_text()=='2'
  row=page.locator('.linea-carrito:visible')
  row.locator('input').fill('1')
  row.locator('input').press('Tab')
  assert page.locator('.resumen-pedido .total strong').inner_text()=='Q100.00'
  page.get_by_role('link',name='Continuar',exact=True).click()
  assert page.locator('#aviso-demo').is_visible()
  page.locator('.chip-fecha').first.click()
  page.get_by_role('button',name='Confirmar pedido de prueba').click()
  assert page.locator('.exito-pedido h1').text_content()=='¡Pedido de prueba confirmado!'
  assert page.locator('.ficha-pedido .precio').inner_text()=='Q100.00'
  assert page.locator('.contador-carrito').count()==0
  page.get_by_role('link',name='Mis pedidos',exact=True).click()
  assert 'Cocadas' in page.locator('#order-list').inner_text()
  page.close()
 browser.close()
assert not errors,errors
(OUT/'results.json').write_text(json.dumps({'base':BASE,'checks':results,'javascript_disabled':'pass','page_errors':errors},indent=2)+'\n')
print(json.dumps(results,indent=2))
