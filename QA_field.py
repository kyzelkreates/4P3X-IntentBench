"""Offline browser checks. Fictional inputs and scripted reviewer choices only."""
import argparse,json,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

def run(b,html):
 c=b.new_context(offline=True,accept_downloads=True,is_mobile=True,has_touch=True,viewport={'width':350,'height':810})
 p=c.new_page();p.set_default_timeout(5000)
 problems=[]
 p.on('pageerror',lambda err:problems.append(str(err)))
 p.on('request',lambda r: problems.append('network') if r.url.startswith(('http:','https:')) else None)
 p.on('dialog',lambda d:d.accept())
 p.set_content(html)
 q=lambda k:p.locator('#ft'+k)
 click=lambda k:q(k).click()
 def get(k):
  with p.expect_download() as d:click(k)
  return json.loads(d.value.path().read_text())
 assert p.evaluate("FieldUI.offer('Please cancel the booking.', 'Please approve the booking.')")
 assert q('Source').is_visible()
 q('Origin').select_option('Practice');q('Provider').select_option('ChatGPT')
 click('Add');assert '0 pairs' in q('N').inner_text()
 q('Consent').check();q('Region').select_option('UK');assert not q('Consent').is_checked()
 q('Consent').check();click('Add');assert '1 pair' in q('N').inner_text()
 for i in range(2):
  click('Next')
  assert 'ChatGPT' not in q('Blind').inner_text() and 'critical' not in q('Blind').inner_text().lower()
  assert not q('Meaning').input_value()
  q('Meaning').select_option('Changed')
  q('Mode').select_option('Standard')
  q('Read').select_option('Easy')
  click('Lock');assert q('Error').inner_text()
  q('Agree').check();click('Lock')
  assert not q('Blind').count()
 assert q('Next').is_disabled()
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
 click('Time');expect(q('Timing')).to_contain_text('median')
 p.locator('summary').filter(has_text='Private files').click()
 report=get('Report')
 assert report['summary']['total']==0 and report['practice']['scored']==1
 assert report['timing']['checks']==30 and 'booking' not in json.dumps(report).lower()
 q('ExportOK').check();pairs=get('Export')
 assert pairs['pairs'][0]['second']['meaning']=='Changed'
 click('Forget');assert '0 pairs' in q('N').inner_text()
 def upload():
  q('ImportOK').check()
  with p.expect_file_chooser() as file:click('Load')
  file.value.set_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(pairs).encode()})
 upload()
 expect(q('N')).to_have_text('1 pair')
 upload()
 expect(p.locator('#toast')).to_contain_text('Duplicate pair')
 p.locator('summary').filter(has_text='Inspect or remove').click()
 click('Inspect');click('Delete');assert '0 pairs' in q('N').inner_text()
 assert not problems,problems
 print('PASS · offline fictitious pair, consent, two blind ratings, timing, aggregate/private exports, import, duplicate rejection, deletion, narrow view and no network requests.')
 c.close()

if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('suite',nargs='?',default='out/IntentSuite.html',type=Path)
 ap.add_argument('--chromium',default=shutil.which('chromium'));args=ap.parse_args()
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-background-networking'])
  try:run(browser,args.suite.read_text())
  finally:browser.close()
