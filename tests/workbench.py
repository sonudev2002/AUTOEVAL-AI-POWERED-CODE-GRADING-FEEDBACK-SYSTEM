"""Offline smoke checks; no cloud credentials required."""
import sys, pathlib, os
from flask import Flask,render_template,session
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
phase=int(sys.argv[1]) if len(sys.argv)>1 else 20
app=Flask('test',root_path=str(root),template_folder='frontend/templates')
app.secret_key='fixture'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page()
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<button class="primary">Test</button>')
 page.add_style_tag(path=str(root/'static/desk.css'))
 page.mouse.move(300,300); page.wait_for_timeout(220); print(page.locator("button").evaluate("b=>getComputedStyle(b).backgroundColor"))
 assert page.locator('button').evaluate('b=>getComputedStyle(b).backgroundColor')=='rgb(79, 70, 229)'
