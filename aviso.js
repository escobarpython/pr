const notice = document.getElementById('shutdown-notice');
const timer = document.getElementById('shutdown-timer');
const closingTime = Date.parse(notice.querySelector('time').dateTime);

function updateTimer() {
  const remaining = Math.ceil((closingTime - Date.now()) / 1000);

  if (remaining <= 0) {
    timer.textContent = 'Encerrado';
    timer.removeAttribute('aria-label');
    return false;
  }

  const days = Math.floor(remaining / 86400);
  const hours = Math.floor(remaining / 3600) % 24;
  const minutes = Math.floor(remaining / 60) % 60;
  const seconds = remaining % 60;
  const clock = [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':');
  timer.textContent = `${days}d ${clock}`;
  timer.setAttribute('aria-label', `${days} dias, ${hours} horas, ${minutes} minutos e ${seconds} segundos`);
  return true;
}

let timerId;
if (updateTimer()) {
  timerId = window.setInterval(() => {
    if (!updateTimer()) window.clearInterval(timerId);
  }, 1000);
}

notice.querySelector('button').addEventListener('click', () => {
  notice.hidden = true;
  window.clearInterval(timerId);
  document.querySelector('.card-header h1').focus({ preventScroll: true });
});
