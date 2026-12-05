// Browser-local demo profiles. Only salted password verifiers are persisted.
const prefix = 'tiramisu-bakery-demo.profile.v1.';
const sessionKey = 'tiramisu-bakery-demo.login.v1';
const toHex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
const randomHex = () => toHex(crypto.getRandomValues(new Uint8Array(16)));
const encoder = new TextEncoder();
const readProfile = email => JSON.parse(localStorage.getItem(prefix + email) || 'null');
const save = user => localStorage.setItem(prefix + user.email, JSON.stringify(user));
async function verifier(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return toHex(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', iterations:600000, salt:encoder.encode(salt)}, key, 256));
}
async function recoveryHash(code) {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(code.trim())));
}
function login(user) {
  sessionStorage.setItem(sessionKey, JSON.stringify({email:user.email, revision:user.revision}));
}
function signedIn() {
  const session = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
  const user = session && readProfile(session.email);
  return user && user.revision === session.revision ? user : null;
}
export function currentProfile() {
  const user = signedIn();
  if (!user) return null;
  const {email, nombre, telefono, direccion} = user;
  return {email, nombre, telefono, direccion};
}
export function setupAccount(route, root) {
  const go = path => location.assign(new URL(path, root));
  const form = document.querySelector('.panel-cuenta form');
  const message = document.createElement('p');
  message.className = 'mensaje-cuenta';
  message.setAttribute('role','status');
  message.hidden = true;
  form.before(message);
  const show = text => { message.textContent = text; message.hidden = false; };
  const page = route.split('/')[1];
  const destination = new URLSearchParams(location.search).get('next') === '/pedido/checkout/' ? 'pedido/checkout/' : 'cuenta/perfil/';
  const user = signedIn();
  if (['perfil','cambiar-clave'].includes(page) && !user) { go('cuenta/entrar/'); return; }
  if (page === 'perfil') {
    document.querySelector('#account-email').textContent = user.email;
    for (const key of ['nombre','telefono','direccion']) form.elements[key].value = user[key] || '';
    document.querySelector('#logout').addEventListener('click', () => { sessionStorage.removeItem(sessionKey); go(''); });
  }
  if (destination === 'pedido/checkout/') {
    for (const link of document.querySelectorAll('.pagina-cuenta a')) {
      if (/\/cuenta\/(registro|entrar)\/$/.test(link.pathname)) link.search = '?next=/pedido/checkout/';
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const email = (data.email || data.username || '').trim().toLowerCase();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (page === 'perfil') {
        Object.assign(user, {nombre:data.nombre.trim(), telefono:data.telefono.trim(), direccion:data.direccion.trim()});
        save(user); location.reload(); return;
      }
      const account = page === 'cambiar-clave' ? user : readProfile(email);
      if (page === 'entrar') {
        if (!account || await verifier(data.password, account.salt) !== account.passwordHash) {
          show('Correo o contraseña incorrectos para esta cuenta local.'); return;
        }
        login(account); go(destination); return;
      }
      if (data.password2 !== undefined && data.password1 !== data.password2) {
        show('Las contraseñas deben coincidir.'); return;
      }
      if (page === 'registro' && account) { show('Ya existe una cuenta local con este correo.'); return; }
      if (page === 'cambiar-clave' && await verifier(data.old, account.salt) !== account.passwordHash) {
        show('La contraseña actual es incorrecta.'); return;
      }
      if (page === 'recuperar' && (!account || await recoveryHash(data.recovery) !== account.recoveryHash)) {
        show('El correo y el código de recuperación no coinciden.'); return;
      }
      const updated = account || {email, nombre:data.nombre.trim(), telefono:data.telefono.trim(), direccion:''};
      updated.salt = randomHex();
      updated.passwordHash = await verifier(data.password1, updated.salt);
      updated.revision = randomHex();
      if (page === 'cambiar-clave') { save(updated); login(updated); go('cuenta/perfil/'); return; }
      const code = randomHex();
      updated.recoveryHash = await recoveryHash(code);
      save(updated); login(updated);
      form.hidden = true;
      show('Guarda tu código de recuperación local: ' + code);
      const link = document.createElement('a');
      link.className = 'boton boton-lleno'; link.href = new URL(destination, root); link.textContent = 'Continuar';
      message.after(link);
    } catch {
      show('No se pudo guardar la cuenta en este navegador. Puedes continuar el pedido como invitado.');
    } finally { button.disabled = false; }
  });
}
