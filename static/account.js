const byId=id=>document.getElementById(id);
const password=byId('register-password');
password.insertAdjacentHTML('afterend','<meter aria-label="Password strength" min="0" max="4" value="0"></meter>');
password.oninput=()=>password.nextElementSibling.value=[password.value.length>=8,password.value.length>=12,/\d/.test(password.value),/[^a-z0-9]/i.test(password.value)].filter(Boolean).length;
for(const prefix of ['','fp-']){
 const field=byId(prefix+'otp'),button=byId(prefix+'resend-btn')||byId('resend-otp-btn');
 Object.assign(field,{inputMode:'numeric',autocomplete:'one-time-code',className:'otpcode'});
 field.oninput=()=>field.value=field.value.replace(/\D/g,'').slice(0,6);
 let timer;
 new MutationObserver(()=>{
  if(field.closest('form').classList.contains('visible')&&field.parentElement.style.display==='block'){
   clearInterval(timer);let seconds=30;button.disabled=true;field.value='';field.focus();
   const tick=()=>{button.textContent=seconds?'Resend in '+seconds+'s':'Resend OTP';if(!seconds--){button.disabled=false;clearInterval(timer)}};
   tick();timer=setInterval(tick,1000);
  }
 }).observe(field.parentElement,{attributes:true,attributeFilter:['style']});
}
const confirmField=byId('confirm_password');
function matchPasswords(){confirmField.setCustomValidity(password.value===confirmField.value?'':'Passwords must match')}
for(const el of [password,confirmField])el.addEventListener('input',matchPasswords);
const email=byId('login-email'),remember=byId('remember-email');
try{email.value=localStorage.getItem('ae.email')||'';remember.checked=!!email.value;
email.form.addEventListener('submit',()=>{if(remember.checked)localStorage.setItem('ae.email',email.value);else localStorage.removeItem('ae.email')})}catch{}
