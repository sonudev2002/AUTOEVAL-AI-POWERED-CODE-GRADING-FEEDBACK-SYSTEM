"""Offline smoke checks; no cloud credentials required."""
import sys, pathlib, os
from flask import Flask,render_template,session
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
phase=int(sys.argv[1]) if len(sys.argv)>1 else 20
app=Flask('test',root_path=str(root),template_folder='frontend/templates')
app.secret_key='fixture'
for endpoint in ["index","about","contact","privacy","login"]:app.add_url_rule("/"+endpoint,endpoint,lambda:"")
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page()
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<button class="primary">Test</button>')
 page.add_style_tag(path=str(root/'static/desk.css'))
 page.mouse.move(300,300); page.wait_for_timeout(220); print(page.locator("button").evaluate("b=>getComputedStyle(b).backgroundColor"))
 assert page.locator('button').evaluate('b=>getComputedStyle(b).backgroundColor')=='rgb(79, 70, 229)'
 if phase>=2:
  page.set_default_timeout(2200)
  def route(r):
   path=r.request.url.split('?')[0].split('https://ae.test/')[-1]
   if path.startswith('static/') and (root/path).is_file():r.fulfill(path=str(root/path))
   elif path=='':r.fulfill(body=html,content_type='text/html')
   else:r.abort()
  page.route('**/*',route)
  with app.test_request_context('/'):html=render_template('index.html')
  page.goto('https://ae.test/')
  page.locator('button:has-text("Create an account")').first.click()
  page.locator('#register-password').fill('Test-Long-123')
  assert page.locator('meter').evaluate('n=>n.value')==4
  page.evaluate("setSignupStep('otp_sent')")
  page.locator('#otp').fill('12 34 56');assert page.locator('#otp').input_value()=='123456'
  assert not errors,errors
